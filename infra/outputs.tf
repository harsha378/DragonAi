output "server_ip" {
  description = "Static IP. Point the A records for dragonai.in and www.dragonai.in here."
  value       = aws_lightsail_static_ip.app.ip_address
}

output "ssh_command" {
  value = "ssh ubuntu@${aws_lightsail_static_ip.app.ip_address}"
}

output "backup_bucket" {
  value = aws_s3_bucket.backups.bucket
}

output "nameservers" {
  description = "Set these at your registrar if manage_dns = true."
  value       = var.manage_dns ? aws_route53_zone.site[0].name_servers : []
}
