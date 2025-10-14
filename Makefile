.PHONY: help build up down restart logs clean backup restore

help:
	@echo "LiveLink Docker Commands"
	@echo "========================"
	@echo "make build     - Build Docker images"
	@echo "make up        - Start all services"
	@echo "make down      - Stop all services"
	@echo "make restart   - Restart all services"
	@echo "make logs      - View logs (all services)"
	@echo "make clean     - Remove all containers and volumes"
	@echo "make backup    - Backup database"
	@echo "make restore   - Restore database from backup"

build:
	docker-compose build

up:
	docker-compose up -d

down:
	docker-compose down

restart:
	docker-compose restart

logs:
	docker-compose logs -f

clean:
	docker-compose down -v
	docker system prune -f

backup:
	@mkdir -p backups
	docker-compose exec livelink-backend sqlite3 /app/db/livelink.db ".backup '/app/db/backup.db'"
	docker cp livelink-backend:/app/db/backup.db ./backups/backup-$$(date +%Y%m%d-%H%M%S).db
	@echo "Backup created in backups/ directory"

restore:
	@read -p "Enter backup file path: " backup_file; \
	docker cp $$backup_file livelink-backend:/app/db/restore.db; \
	docker-compose exec livelink-backend sqlite3 /app/db/livelink.db ".restore '/app/db/restore.db'"; \
	echo "Database restored from $$backup_file"
