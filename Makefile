.PHONY: help build up down restart logs clean backup restore health

help:
	@echo "LiveLink Docker Commands"
	@echo "========================"
	@echo "make build     - Build Docker image"
	@echo "make up        - Start service"
	@echo "make down      - Stop service"
	@echo "make restart   - Restart service"
	@echo "make logs      - View logs"
	@echo "make health    - Check application health"
	@echo "make clean     - Remove container and volumes"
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

health:
	@curl -f http://localhost:3001/health || echo "Service is not healthy"

clean:
	docker-compose down -v
	docker system prune -f

backup:
	@mkdir -p backups
	docker exec livelink sqlite3 /app/db/livelink.db ".backup '/app/db/backup.db'"
	docker cp livelink:/app/db/backup.db ./backups/backup-$$(date +%Y%m%d-%H%M%S).db
	@echo "Backup created in backups/ directory"

restore:
	@read -p "Enter backup file path: " backup_file; \
	docker cp $$backup_file livelink:/app/db/restore.db; \
	docker exec livelink sqlite3 /app/db/livelink.db ".restore '/app/db/restore.db'"; \
	docker-compose restart; \
	echo "Database restored from $$backup_file"
