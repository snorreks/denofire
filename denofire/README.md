# denofire<!-- omit in toc -->

[![JSR](https://jsr.io/badges/@snorreks/denofire)](https://jsr.io/@snorreks/denofire)

Denofire is a comprehensive toolchain for deploying Cloud Functions for Firebase using Deno. It enables you to write your functions in TypeScript/Deno and deploy them seamlessly to Google Cloud Functions (v2), leveraging native Deno tooling and esbuild for optimal performance.

Based on the [nx-cloud-functions-deployer](https://github.com/snorreks/nx-cloud-functions-deployer) philosophy, but built from the ground up for the Deno ecosystem.

## Features

- **Deno-First**: Write functions in standard Deno TypeScript.
- **JSR Support**: Fully compatible with JSR imports.
- **Auto-Discovery**: Automatically finds and deploys functions based on your file structure.
- **Optimized Builds**: Uses esbuild to bundle functions into small, efficient packages.
- **Multi-Environment**: robust flavor support (development/production).
- **Type Safety**: Helper functions for strongly-typed triggers (Firestore, HTTP, Scheduler, etc.).

## Installation

Add `denofire` to your project via JSR:

```bash
deno add @snorreks/denofire
```

Or manually in `deno.json`:

```json
{
  "imports": {
    "denofire": "jsr:@snorreks/denofire@^1.0.0",
    "denofire-cli": "jsr:@snorreks/denofire@^1.0.0/cli"
  }
}
```

## Quick Start

### 1. Setup Deployment Task

Add a `deploy` task to your `deno.json` to run the Denofire CLI:

```json
{
  "tasks": {
    "deploy": "deno run -A --unstable-kv jsr:@snorreks/denofire/cli deploy"
  }
}
```

### 2. Create a Function

Create a file in your functions directory (default: `src/controllers`):

```typescript
// src/controllers/api/hello.ts
import { onRequest } from 'denofire';

export default onRequest((req, res) => {
  res.send({ message: "Hello from Denofire!" });
}, {
  region: 'europe-west1'
});
```

### 3. Deploy

Run the deploy task:

```bash
deno task deploy --flavor development
```

## Usage Guide

### Helper Functions

Denofire provides type-safe helpers for all major Firebase triggers.

#### HTTP Requests
```typescript
import { onRequest } from 'denofire';

export default onRequest((req, res) => {
  res.send("Hello World");
});
```

#### Firestore Triggers
```typescript
import { onCreated } from 'denofire';

export default onCreated(({ data, id }) => {
  console.log(`Document ${id} created with data:`, data);
}, {
  document: 'users/{userId}'
});
```

#### Scheduled Functions
```typescript
import { onSchedule } from 'denofire';

export default onSchedule(() => {
  console.log("Running daily cleanup...");
}, {
  schedule: 'every day 00:00'
});
```

### Folder Structure

Denofire uses a file-system based routing for discovery. Recommended structure:

```
src/
├── controllers/
│   ├── api/          # HTTP requests
│   ├── firestore/    # Firestore triggers
│   ├── scheduler/    # Scheduled tasks
│   └── auth/         # Auth triggers
```

### Configuration

You can configure deployment options via CLI flags or within your function definitions.

**Common CLI Options:**
- `--flavor`: Target environment (e.g., `production`, `development`).
- `--only`: Deploy specific functions.
- `--dry-run`: Build without deploying.

## License

MIT
