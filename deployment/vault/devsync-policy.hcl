# Least-privilege policy for the backend/CI to read (not write or delete)
# DevSync's secrets. Apply with:
#   vault policy write devsync-read devsync-policy.hcl
#   vault token create -policy=devsync-read
path "secret/data/devsync" {
  capabilities = ["read"]
}

path "secret/metadata/devsync" {
  capabilities = ["read", "list"]
}
