terraform {
  required_version = ">= 1.5"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Optional: keep state in S3 once you have a bucket for it (state contains the backup IAM key).
  # backend "s3" { bucket = "..." key = "dragonai/terraform.tfstate" region = "ap-south-1" }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = { Project = "dragonai", ManagedBy = "terraform" }
  }
}
