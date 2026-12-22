package ai.devsync.backend;

import java.net.URI;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class ApiErrors {
    private static final Logger log = LoggerFactory.getLogger(ApiErrors.class);

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail invalidArgument(IllegalArgumentException exception) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, exception.getMessage());
        problem.setType(URI.create("https://devsync.ai/problems/invalid-argument"));
        problem.setTitle("Invalid request");
        return problem;
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail validationFailed(MethodArgumentNotValidException exception) {
        String detail = exception.getBindingResult().getFieldErrors().stream()
            .map(error -> error.getField() + " " + error.getDefaultMessage())
            .reduce((a, b) -> a + "; " + b)
            .orElse("Request failed validation");
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detail);
        problem.setType(URI.create("https://devsync.ai/problems/invalid-argument"));
        problem.setTitle("Invalid request");
        return problem;
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ProblemDetail malformedBody(HttpMessageNotReadableException exception) {
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request body is missing or malformed");
        problem.setType(URI.create("https://devsync.ai/problems/invalid-argument"));
        problem.setTitle("Invalid request");
        return problem;
    }

    // ResponseStatusException (used throughout the services for 404/403/409) must be
    // handled explicitly here and come before the Exception catch-all below, or that
    // broader handler would swallow it and turn every one of those into a 500.
    @ExceptionHandler(ResponseStatusException.class)
    public ProblemDetail statusCarryingError(ResponseStatusException exception) {
        return exception.getBody() != null ? exception.getBody()
            : ProblemDetail.forStatus(exception.getStatusCode());
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail unexpected(Exception exception) {
        log.error("Unhandled exception", exception);
        var problem = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
            "Something went wrong. Please try again.");
        problem.setType(URI.create("https://devsync.ai/problems/internal-error"));
        problem.setTitle("Internal error");
        return problem;
    }
}
