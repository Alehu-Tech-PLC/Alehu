"""Assign a safety alert to the nearest police officer with a known location."""
from app.models.alert import Alert
from app.models.device import Device
from app.services.geo import nearest_officer, officer_public


def assign_nearest_officer(alert: Alert, device: Device | None = None) -> dict | None:
    device = device or alert.device
    lat = device.last_latitude if device else None
    lng = device.last_longitude if device else None
    if lat is None or lng is None:
        return None

    match = nearest_officer(lat, lng)
    if not match:
        return None

    officer, distance_km = match
    alert.assigned_officer_id = officer.id
    alert.assigned_distance_km = distance_km
    return officer_public(officer, distance_km)
