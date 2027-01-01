# Local staging

The staging deployment runs an isolated PostgreSQL database, web process and
document worker using Docker Compose. It uses the bundled demonstration
corpus and local answer mode. It does not load the project's local .env file.

Requirements are Docker with Compose and access to the Node and PostgreSQL
container images and npm packages.

```powershell
.\scripts\staging.ps1 up
.\scripts\staging.ps1 status
.\scripts\staging.ps1 check
.\scripts\staging.ps1 down
```

The first start creates .staging.env with a local database value and port.
The web interface defaults to http://localhost:3300. Edit STAGING_PORT in
that file if the port is occupied. The check runs automatically after startup.

The named database volume persists across down and up. The down command stops
the services and preserves the volume. Staging uses the separate Compose
project name govguide-staging. The migration service runs before the web and
worker services.

The acceptance check verifies liveness, PostgreSQL and worker readiness,
and local citation evaluations. It does not validate live Gemini answers,
formal policy approval or database restoration. Run those separately using
the release acceptance checklist.

This is a local staging environment for demonstration and rehearsal. It is
not an institutional deployment. Container-local application records outside
PostgreSQL are not retained when containers are replaced.

## End-to-end release check

With staging running, execute

```powershell
.\scripts\staging.ps1 e2e
```

The check signs in with the demo employee, pauses the staging worker, uploads
a synthetic policy, and simulates an expired processing lease. It restarts
the worker, waits for recovery, approves the document, and checks that a
question cites it. It removes the test document and job afterward. Application
activity records may remain. The worker is restarted in the cleanup path if
a check fails.

The test targets the local Compose project and its configured loopback port.
It briefly interrupts staging document processing. It simulates a lost lease
rather than killing a worker during OCR.
