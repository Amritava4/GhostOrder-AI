terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.0"
    }
  }
}
variable "project" { type = string }
variable "region" { type = string }
variable "image" { type = string }
variable "service_account" { type = string }
variable "model" { type = string }
variable "secrets" {
  type = map(string)
  validation {
    condition     = alltrue([for k in ["DATABASE_URL", "DEMO_TOKEN", "GEMINI_API_KEY"] : contains(keys(var.secrets), k)])
    error_message = "Supply required Secret Manager names."
  }
}
provider "google" {
  project = var.project
  region  = var.region
}
resource "google_cloud_run_v2_service" "desk" {
  name     = "ghostorder-desk"
  location = var.region
  template {
    service_account = var.service_account
    scaling { max_instance_count = 1 }
    containers {
      image = var.image
      ports { container_port = 8080 }
      resources { limits = { memory = "2Gi", cpu = "1" } }
      env {
        name  = "GEMINI_MODEL"
        value = var.model
      }
      env {
        name  = "PRIVATE_SIMULATOR"
        value = "1"
      }
      dynamic "env" {
        for_each = var.secrets
        content {
          name = env.key
          value_source {
            secret_key_ref {
              secret  = env.value
              version = "latest"
            }
          }
        }
      }
    }
  }
}
output "desk_url" { value = google_cloud_run_v2_service.desk.uri }
