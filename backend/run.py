"""Entry point for the Flask application."""
import sys
from app import create_app
from app.seed import seed_db

app = create_app()


@app.cli.command('seed-db')
def seed_command():
    """Seed initial sample data (roles, users, customers, devices)."""
    seed_db(app)


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--seed':
        seed_db(app)
    else:
        # Bind both localhost loopback forms on Windows while CORS restricts browser origins.
        app.run(host='0.0.0.0', port=5000, debug=True)
