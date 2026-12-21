variable "aws_region" {
  description = "AWS region to deploy into."
  type        = string
  default     = "us-east-1"
}

variable "project" {
  description = "Short name used to prefix/tag every resource."
  type        = string
  default     = "devsync"
}

variable "vpc_cidr" {
  type    = string
  default = "10.42.0.0/16"
}

variable "availability_zones" {
  description = "At least 2, for subnet spread and RDS Multi-AZ."
  type        = list(string)
  default     = ["us-east-1a", "us-east-1b"]
}

variable "db_name" {
  type    = string
  default = "devsync"
}

variable "db_username" {
  type    = string
  default = "devsync"
}

variable "db_password" {
  description = "Set via TF_VAR_db_password or a .tfvars file that is never committed - do not hardcode this."
  type        = string
  sensitive   = true
}

variable "db_instance_class" {
  type    = string
  default = "db.t4g.micro"
}

variable "eks_node_instance_type" {
  type    = string
  default = "t3.medium"
}

variable "eks_node_desired_size" {
  type    = number
  default = 2
}
