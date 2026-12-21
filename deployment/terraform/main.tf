# Terraform scaffold for running DevSync AI on AWS: a VPC, an EKS cluster
# (to run the manifests in ../kubernetes), a managed RDS Postgres instance,
# and ECR repositories for the backend/frontend images.
#
# This is a TEMPLATE: written and `terraform validate`-checked in this
# session, but never applied against a real AWS account (none was available
# here, and doing so would cost real money). Review every value - region,
# instance sizes, CIDR ranges - before running `terraform apply` for real.
terraform {
  required_version = ">= 1.6.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Uncomment and configure for real use - local state is fine for trying
  # this out, but unsafe for a team or anything you care about losing.
  # backend "s3" {
  #   bucket         = "devsync-terraform-state"
  #   key            = "devsync/terraform.tfstate"
  #   region         = "us-east-1"
  #   dynamodb_table = "devsync-terraform-locks"
  #   encrypt        = true
  # }
}

provider "aws" {
  region = var.aws_region
}
