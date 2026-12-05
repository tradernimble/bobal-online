# Project Context

- **Project:** bobal
- **Created:** 2026-12-05

## Core Context

Agent Basher initialized and ready for work.

## Recent Updates

📌 Team initialized on 2026-12-05

## Learnings

- 2026-12-05: Local root .env SMTP fields filled for booking-confirmation email. Existing NotificationsService SMTP wiring was already correct (no code change). GoDaddy SMTP on 587 accepted a smoke send; NotificationLog email status=sent. Nest live endpoint not exercised due to Show.mediaUrl TypeORM error and remote DB schema gap (smoke used mirrored sendEmail path + local Docker DB).
