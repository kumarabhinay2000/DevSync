package ai.devsync.backend;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

/** Bounded, deterministic source inspection. Results are candidates, never a claim of semantic certainty. */
final class InsightEngine {
    private InsightEngine() {}

    record Evidence(String revision, String path, int startLine, int endLine, String excerpt) {}
    record Item(String label, String detail, Evidence evidence) {}
    record Result(String feature, String title, String summary, List<Item> items, String limitation) {}
    record Freshness(boolean current, String status, String checkedRevision, String latestRevision,
                     Evidence latestEvidence) {}
    record ProjectSnapshot(String name, SourceSnapshotService.Snapshot snapshot) {}

    private static final Set<String> STOP = Set.of("the", "and", "for", "with", "from", "this", "that",
        "when", "where", "what", "does", "have", "into", "your", "error", "failed", "failure", "code", "file");
    private static final Pattern WORD = Pattern.compile("[a-zA-Z][a-zA-Z0-9_]{2,}");
    private static final Pattern FILE_TOKEN = Pattern.compile("[A-Za-z0-9_./\\\\-]+\\.(?:java|ts|tsx|js|jsx|py)");

    static Result impact(SourceSnapshotService.Snapshot snapshot, String path) {
        file(snapshot, path);
        String stem = stem(path);
        var items = new ArrayList<Item>();
        for (var candidate : snapshot.files()) {
            if (candidate.path().equals(path)) continue;
            int line = firstLine(candidate.content(), stem);
            if (line > 0) items.add(new Item(candidate.path(), "References " + stem + "; inspect before changing the selected file.",
                evidence(snapshot.revision(), candidate, line)));
        }
        return result("impact", "Change impact candidates",
            items.size() + " source files mention " + stem + ".", items,
            "Text references are candidates. Runtime behavior and indirect dependencies are not proven.");
    }

    static Result issue(SourceSnapshotService.Snapshot snapshot, String description) {
        var terms = terms(description);
        if (terms.isEmpty()) throw new IllegalArgumentException("Describe the issue with at least one specific term");
        record Match(int score, Item item) {}
        var matches = new ArrayList<Match>();
        for (var file : snapshot.files()) {
            String lowerPath = file.path().toLowerCase(Locale.ROOT);
            String[] lines = lines(file.content());
            int score = 0;
            int bestLine = 0;
            int bestLineScore = 0;
            for (String term : terms) if (lowerPath.contains(term)) score += 4;
            for (int i = 0; i < lines.length; i++) {
                int lineScore = 0;
                String lower = lines[i].toLowerCase(Locale.ROOT);
                for (String term : terms) if (lower.contains(term)) lineScore++;
                score += lineScore;
                if (lineScore > bestLineScore) { bestLine = i + 1; bestLineScore = lineScore; }
            }
            if (score > 0) matches.add(new Match(score,
                new Item(file.path(), "Matched issue terms; score " + score + ".",
                    evidence(snapshot.revision(), file, bestLine > 0 ? bestLine : 1))));
        }
        matches.sort(Comparator.comparingInt(Match::score).reversed());
        var items = matches.stream().limit(8).map(Match::item).toList();
        return result("issue", "Likely places to investigate",
            items.isEmpty() ? "No matching source found." : "Ranked " + items.size() + " source files by issue terms.", items,
            "Lexical matches are leads, not a diagnosed root cause.");
    }

    static Result apiFlow(SourceSnapshotService.Snapshot snapshot, String route) {
        if (route == null || route.isBlank() || route.length() > 200) throw new IllegalArgumentException("Provide an API route");
        var items = new ArrayList<Item>();
        for (var file : snapshot.files()) {
            String[] lines = lines(file.content());
            String classPrefix = "";
            for (int i = 0; i < lines.length; i++) {
                String line = lines[i];
                if (line.contains("@RequestMapping(") && classPrefix.isEmpty()) classPrefix = quoted(line);
                if (!line.matches(".*@(?:Get|Post|Put|Patch|Delete|Request)Mapping\\(.*")) continue;
                String mapped = quoted(line);
                if (mapped.isEmpty()) continue;
                if (!mapped.equals(route) && !(classPrefix + mapped).equals(route)) continue;
                items.add(new Item("Route declaration", file.path(), evidence(snapshot.revision(), file, i + 1)));
                int end = Math.min(i + 35, lines.length);
                for (int j = i + 1; j < end; j++) {
                    if (!lines[j].matches(".*\\b(?:service|repository|jdbc|client)\\.[A-Za-z_][A-Za-z0-9_]*\\(.*")) continue;
                    items.add(new Item("Call from route", file.path(), evidence(snapshot.revision(), file, j + 1)));
                    String method = lines[j].replaceFirst(".*\\b(?:service|repository|jdbc|client)\\.([A-Za-z_][A-Za-z0-9_]*)\\(.*", "$1");
                    if (method.equals("query") || method.equals("update")) continue;
                    for (var other : snapshot.files()) {
                        if (other.path().equals(file.path())) continue;
                        int declaration = firstMethodDeclaration(other.content(), method);
                        if (declaration > 0) items.add(new Item("Possible method definition", other.path(),
                            evidence(snapshot.revision(), other, declaration)));
                    }
                    break;
                }
            }
        }
        return result("apiFlow", "API request path",
            items.isEmpty() ? "No route declaration found in this snapshot." : "Found route and direct call candidates.", items,
            "Static route and call matching does not establish every runtime branch or database operation.");
    }

    static Result dependencies(String projectName, List<ProjectSnapshot> otherProjects) {
        var items = new ArrayList<Item>();
        for (var other : otherProjects) {
            var snapshot = other.snapshot();
            for (var file : snapshot.files()) {
                int line = firstLine(file.content(), projectName);
                if (line > 0) items.add(new Item(other.name() + " / " + file.path(),
                    "Mentions " + projectName + " in another accessible project.",
                    evidence(snapshot.revision(), file, line)));
            }
        }
        return result("dependencies", "Cross-project references",
            items.isEmpty() ? "No direct text references found in accessible snapshots." : items.size() + " possible references found.", items,
            "A name mention is not proof of a runtime dependency; inaccessible projects are excluded.");
    }

    static Result compare(SourceSnapshotService.Snapshot before, SourceSnapshotService.Snapshot after) {
        var oldFiles = map(before.files());
        var newFiles = map(after.files());
        var paths = new LinkedHashSet<String>();
        paths.addAll(oldFiles.keySet()); paths.addAll(newFiles.keySet());
        var items = new ArrayList<Item>();
        for (String path : paths) {
            var oldFile = oldFiles.get(path);
            var newFile = newFiles.get(path);
            if (oldFile != null && newFile != null && oldFile.content().equals(newFile.content())) continue;
            String kind = oldFile == null ? "Added" : newFile == null ? "Removed" : "Changed";
            var sample = newFile != null ? newFile : oldFile;
            int line = oldFile == null || newFile == null ? 1 : firstDifferentLine(oldFile.content(), newFile.content());
            items.add(new Item(path, kind + " between " + before.revision() + " and " + after.revision() + ".",
                evidence(newFile != null ? after.revision() : before.revision(), sample, line)));
        }
        return result("compare", "Revision comparison", items.size() + " files changed.", items,
            "This is a file-content comparison; it does not infer behavior or detect renames.");
    }

    static Freshness freshness(SourceSnapshotService.Snapshot oldSnapshot, SourceSnapshotService.Snapshot latest,
                               String path, int startLine, int endLine) {
        if (startLine < 1 || endLine < startLine || endLine - startLine > 500)
            throw new IllegalArgumentException("Invalid source line range");
        var oldFile = file(oldSnapshot, path);
        var newFile = map(latest.files()).get(path);
        String[] oldLines = lines(oldFile.content());
        if (endLine > oldLines.length) throw new IllegalArgumentException("Range exceeds source file");
        if (newFile == null) return new Freshness(false, "SOURCE_REMOVED", oldSnapshot.revision(), latest.revision(), null);
        String[] newLines = lines(newFile.content());
        String cited = String.join("\n", Arrays.copyOfRange(oldLines, startLine - 1, endLine));
        if (endLine <= newLines.length && cited.equals(String.join("\n", Arrays.copyOfRange(newLines, startLine - 1, endLine))))
            return new Freshness(true, "UNCHANGED", oldSnapshot.revision(), latest.revision(),
                evidence(latest.revision(), newFile, startLine));
        for (int i = 0; i + (endLine - startLine) < newLines.length; i++) {
            if (cited.equals(String.join("\n", Arrays.copyOfRange(newLines, i, i + endLine - startLine + 1))))
                return new Freshness(false, "MOVED", oldSnapshot.revision(), latest.revision(),
                    evidence(latest.revision(), newFile, i + 1));
        }
        return new Freshness(false, "CHANGED", oldSnapshot.revision(), latest.revision(),
            evidence(latest.revision(), newFile, Math.min(startLine, newLines.length)));
    }

    static Result tests(SourceSnapshotService.Snapshot snapshot, String path) {
        file(snapshot, path);
        String stem = stem(path).toLowerCase(Locale.ROOT);
        var items = new ArrayList<Item>();
        for (var candidate : snapshot.files()) {
            String lower = candidate.path().toLowerCase(Locale.ROOT);
            if (!isTest(lower)) continue;
            int line = firstLine(candidate.content(), stem);
            if (lower.contains(stem) || line > 0) items.add(new Item(candidate.path(), "Potentially related test file.",
                evidence(snapshot.revision(), candidate, line > 0 ? line : 1)));
        }
        return result("tests", "Related test candidates",
            items.isEmpty() ? "No matching test file found in this snapshot." : items.size() + " possible test files found.", items,
            "File-name and text matching cannot measure test coverage.");
    }

    static Result owners(SourceSnapshotService.Snapshot snapshot, String path) {
        file(snapshot, path);
        var items = new ArrayList<Item>();
        var files = map(snapshot.files());
        for (String location : List.of(".github/CODEOWNERS", "CODEOWNERS", "docs/CODEOWNERS")) {
            var ownersFile = files.get(location);
            if (ownersFile == null) continue;
            String[] rows = lines(ownersFile.content());
            for (int i = 0; i < rows.length; i++) {
                String rule = rows[i].strip();
                if (rule.isEmpty() || rule.startsWith("#")) continue;
                String[] parts = rule.split("\\s+");
                if (parts.length < 2 || !ownerPattern(parts[0], path)) continue;
                items.clear(); // GitHub uses the last matching rule within the active CODEOWNERS file.
                items.add(new Item(String.join(" ", Arrays.copyOfRange(parts, 1, parts.length)),
                    "Matching ownership rule for " + path + ".", evidence(snapshot.revision(), ownersFile, i + 1)));
            }
            break;
        }
        return result("owners", "Code owners",
            items.isEmpty() ? "No matching CODEOWNERS rule found." : "Found a matching ownership rule.", items,
            "Simple CODEOWNERS patterns are supported; GitHub permissions and team membership are not verified.");
    }

    static Result ci(SourceSnapshotService.Snapshot snapshot, String log) {
        if (log == null || log.isBlank() || log.length() > 10000) throw new IllegalArgumentException("Log must be 1–10000 characters");
        String lower = log.toLowerCase(Locale.ROOT);
        String category = lower.contains("cannot find symbol") || lower.contains("compilation") ? "Compilation failure"
            : lower.contains("assertionerror") || lower.contains("expected:") ? "Test assertion failure"
            : lower.contains("timeout") || lower.contains("timed out") ? "Timeout"
            : lower.contains("nullpointerexception") ? "Null pointer failure" : "Unclassified failure";
        var tokens = new LinkedHashSet<String>();
        var matcher = FILE_TOKEN.matcher(log);
        while (matcher.find() && tokens.size() < 20) tokens.add(matcher.group().replace('\\', '/'));
        var items = new ArrayList<Item>();
        for (var source : snapshot.files()) {
            String name = source.path().substring(source.path().lastIndexOf('/') + 1);
            String symbol = stem(source.path());
            boolean mentioned = tokens.stream().anyMatch(token -> token.endsWith(name)) ||
                (symbol.length() >= 5 && Pattern.compile("\\b" + Pattern.quote(symbol) + "\\b").matcher(log).find());
            if (!mentioned) continue;
            var linePattern = Pattern.compile(Pattern.quote(name) + ":(\\d+)");
            var lineMatch = linePattern.matcher(log);
            boolean hasLine = lineMatch.find();
            int line = 1;
            if (hasLine) {
                try { line = Integer.parseInt(lineMatch.group(1)); }
                catch (NumberFormatException ignored) { hasLine = false; }
            }
            items.add(new Item(source.path(), "The supplied log names this source file" +
                (hasLine ? " near line " + line : "") + ".",
                evidence(snapshot.revision(), source, line)));
        }
        return result("ci", "CI failure explanation",
            category + ". " + (items.isEmpty() ? "No source file in the log matched this snapshot." :
                items.size() + " matching source files found."), items,
            "The log is processed transiently. Classification and filenames are investigation leads, not a confirmed root cause.");
    }

    private static Result result(String feature, String title, String summary, List<Item> items, String limitation) {
        return new Result(feature, title, summary, List.copyOf(items.stream().limit(50).toList()), limitation);
    }

    private static SourceSnapshotService.SourceFile file(SourceSnapshotService.Snapshot snapshot, String path) {
        if (path == null || path.isBlank()) throw new IllegalArgumentException("Provide a source path");
        var found = map(snapshot.files()).get(path);
        if (found == null) throw new IllegalArgumentException("Source path is not in this snapshot");
        return found;
    }

    private static Map<String, SourceSnapshotService.SourceFile> map(List<SourceSnapshotService.SourceFile> files) {
        var result = new LinkedHashMap<String, SourceSnapshotService.SourceFile>();
        for (var file : files) result.put(file.path(), file);
        return result;
    }

    private static Evidence evidence(String revision, SourceSnapshotService.SourceFile file, int line) {
        String[] lines = lines(file.content());
        int safe = Math.max(1, Math.min(line, lines.length));
        String excerpt = lines[safe - 1].strip();
        return new Evidence(revision, file.path(), safe, safe,
            excerpt.length() > 220 ? excerpt.substring(0, 220) + "…" : excerpt);
    }

    private static String[] lines(String content) { return content.split("\\R", -1); }

    private static String stem(String path) {
        String name = path.substring(path.lastIndexOf('/') + 1);
        int dot = name.lastIndexOf('.');
        return dot < 0 ? name : name.substring(0, dot);
    }

    private static int firstLine(String content, String term) {
        String[] rows = lines(content);
        for (int i = 0; i < rows.length; i++)
            if (rows[i].toLowerCase(Locale.ROOT).contains(term.toLowerCase(Locale.ROOT))) return i + 1;
        return 0;
    }

    private static int firstMethodDeclaration(String content, String method) {
        String[] rows = lines(content);
        Pattern pattern = Pattern.compile("\\b" + Pattern.quote(method) + "\\s*\\(");
        for (int i = 0; i < rows.length; i++)
            if (pattern.matcher(rows[i]).find() && !rows[i].contains("." + method + "(")) return i + 1;
        return 0;
    }

    private static int firstDifferentLine(String before, String after) {
        String[] a = lines(before), b = lines(after);
        for (int i = 0; i < Math.min(a.length, b.length); i++) if (!a[i].equals(b[i])) return i + 1;
        return Math.max(1, Math.min(a.length, b.length));
    }

    private static String quoted(String text) {
        int start = text.indexOf('"');
        if (start < 0) return "";
        int end = text.indexOf('"', start + 1);
        return end < 0 ? "" : text.substring(start + 1, end);
    }

    private static List<String> terms(String text) {
        if (text == null || text.isBlank() || text.length() > 4000) throw new IllegalArgumentException("Issue text must be 1–4000 characters");
        var found = new LinkedHashSet<String>();
        var matcher = WORD.matcher(text.toLowerCase(Locale.ROOT));
        while (matcher.find() && found.size() < 20) if (!STOP.contains(matcher.group())) found.add(matcher.group());
        return List.copyOf(found);
    }

    private static boolean isTest(String path) {
        return path.contains("/test/") || path.contains("/tests/") || path.endsWith("test.java")
            || path.endsWith("spec.ts") || path.endsWith("test.ts") || path.endsWith("test.tsx")
            || path.endsWith("spec.tsx") || path.startsWith("test/") || path.startsWith("tests/");
    }

    private static boolean ownerPattern(String rule, String path) {
        String normalized = rule.startsWith("/") ? rule.substring(1) : rule;
        StringBuilder regex = new StringBuilder();
        for (int i = 0; i < normalized.length(); i++) {
            char c = normalized.charAt(i);
            if (c == '*') {
                if (i + 1 < normalized.length() && normalized.charAt(i + 1) == '*') { regex.append(".*"); i++; }
                else regex.append("[^/]*");
            } else if (c == '?') regex.append("[^/]");
            else if (".()[]{}+$^|\\".indexOf(c) >= 0) regex.append('\\').append(c);
            else regex.append(c);
        }
        if (normalized.endsWith("/")) regex.append(".*");
        String expression = regex.toString();
        if (!normalized.contains("/")) return Pattern.matches(expression, path.substring(path.lastIndexOf('/') + 1));
        return Pattern.matches(expression, path);
    }
}
