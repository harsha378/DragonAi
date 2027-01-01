variable "region" {
  description = "AWS region. ap-south-1 (Mumbai) is the only region with full access under this account's region policy."
  type        = string
  default     = "ap-south-1"
}

variable "domain" {
  description = "Apex domain. The site is served on www.<domain>; the apex redirects to it."
  type        = string
  default     = "dragonai.in"
}

variable "bundle_id" {
  description = "Lightsail plan: nano_3_1 (512MB), micro_3_1 (1GB, ~$7), small_3_1 (2GB, ~$12), medium_3_1 (4GB, ~$24)."
  type        = string
  default     = "micro_3_1"
}

variable "ssh_public_key" {
  description = "Contents of your SSH public key (e.g. ~/.ssh/id_ed25519.pub). Used to log in and deploy."
  type        = string
}

variable "ssh_allowed_cidrs" {
  description = "Who may reach SSH (port 22). Restrict to your own IP, e.g. [\"203.0.113.7/32\"]."
  type        = list(string)
  default     = ["0.0.0.0/0"]
}

variable "backup_retention_days" {
  description = "How long nightly backups are kept in S3."
  type        = number
  default     = 30
}

variable "manage_dns" {
  description = "Create a Route 53 hosted zone + records. Leave false if DNS stays at your registrar."
  type        = bool
  default     = false
}
