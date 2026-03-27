import numpy as np

def sanitize_data(obj):
    """Recursively convert numpy types to python types for JSON serialization."""
    if isinstance(obj, dict):
        return {k: sanitize_data(v) for k, v in obj.items()}
    elif isinstance(obj, list):
        return [sanitize_data(i) for i in obj]
    elif isinstance(obj, (np.int64, np.int32, np.integer)):
        return int(obj)
    elif isinstance(obj, (np.float64, np.float32, np.floating)):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return sanitize_data(obj.tolist())
    elif isinstance(obj, float) and np.isnan(obj):
        return None
    return obj