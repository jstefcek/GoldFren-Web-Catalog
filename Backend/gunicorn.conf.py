# Gunicorn configuration file
bind = "0.0.0.0:8000"

# Workers settings
workers = 2
worker_class = "sync"

# Timeout and network settings
timeout = 120
max_requests = 1200
max_requests_jitter = 200
worker_tmp_dir = "/dev/shm"

# Logging settings
preload_app = True
accesslog = "-"
errorlog = "-"
loglevel = "info"

# Enable output capturing
capture_output = True

def pre_fork(server, worker):
    # Preloaded Django must never pass the parent's SQL sockets to a worker.
    from django.db import connections

    connections.close_all()
