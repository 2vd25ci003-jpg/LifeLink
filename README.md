# Community Blood Donor Registry and Emergency Request System

A starter full-stack Java project suitable for opening in Antigravity IDE (or any IDE that supports Java/Maven).

## Technology
- Frontend: HTML, CSS, JavaScript
- Backend: Java 17, Spring Boot 3, Spring Data JPA, Bean Validation
- Database: MySQL 8
- API: REST

## Features
- Register voluntary donors with contact consent
- Search donors by blood group and village/locality
- Submit emergency blood requests
- View request status
- Administrator endpoint to update request status (protect this before public deployment)

> Important: This is a community communication tool, not a medical service. It does not verify donor fitness, blood-group accuracy, availability or compatibility. Contact an authorized hospital/blood bank for urgent needs and all screening/testing.

## Requirements
- JDK 17+
- Maven 3.8+
- MySQL 8+
- Antigravity IDE or another Java IDE

## 1. Create the database
Open MySQL and run:

```sql
CREATE DATABASE blood_donor_registry;
```

## 2. Configure database credentials
Set environment variables before running, or edit `src/main/resources/application.properties`.

Linux/macOS:
```bash
export DB_USERNAME=root
export DB_PASSWORD=your_mysql_password
```

Windows PowerShell:
```powershell
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
```

## 3. Run the application
From the project root:

```bash
mvn spring-boot:run
```

Open:
`http://localhost:8080`

## 4. API endpoints
- `POST /api/donors` — register donor
- `GET /api/donors?bloodGroup=O%2B&village=Example` — search donors (both filters optional)
- `POST /api/requests` — create emergency request
- `GET /api/requests/{id}` — get request by ID
- `GET /api/requests` — list requests (prototype/demo)
- `PATCH /api/requests/{id}/status?status=CONTACTED` — update status (demo only; secure before deployment)

## Example donor JSON
```json
{
  "fullName": "Sample Donor",
  "mobile": "9876543210",
  "bloodGroup": "O+",
  "village": "Example Village",
  "email": "donor@example.com",
  "consentToContact": true
}
```

## Example emergency request JSON
```json
{
  "requesterName": "Sample Requester",
  "contactNumber": "9876543210",
  "bloodGroup": "O+",
  "hospitalName": "Example Hospital",
  "location": "Example Town",
  "urgency": "URGENT",
  "details": "Please contact the requester."
}
```

## Before real deployment
1. Add authentication and role-based authorization, especially for administrator functions.
2. Use HTTPS and secure secrets; do not commit database passwords.
3. Add consent withdrawal, record correction/deletion and retention policies.
4. Limit personal data shown in search results and add audit logging/rate limiting.
5. Verify contact details and maintain clear data ownership.
6. Never treat a registry match as medical compatibility or donor eligibility.
7. Use a production database, backups, monitoring and appropriate privacy/legal review.
