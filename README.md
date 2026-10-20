# WattWise AI

**Live Demo:** https://watt-wise-ai-tan.vercel.app

WattWise AI is a smart classroom energy-monitoring web application
designed to help educational institutions understand classroom energy
usage, identify potential wastage, and make more informed energy-saving
decisions. It combines an interactive dashboard, classroom-level
monitoring, alerts, analytics, reports, and energy-saving
recommendations in one interface.

> **Prototype note:** The current MVP uses simulated IoT telemetry to
> demonstrate the monitoring workflow. It is not currently connected to
> physical classroom sensors. The architecture can be extended to
> support hardware such as ESP32-based sensors in a future iteration.

## Table of Contents

-   [Overview](#overview)
-   [Problem Statement](#problem-statement)
-   [Proposed Solution](#proposed-solution)
-   [Key Features](#key-features)
-   [How It Works](#how-it-works)
-   [Technology Stack](#technology-stack)
-   [Architecture](#architecture)
-   [Getting Started](#getting-started)
-   [Environment Variables](#environment-variables)
-   [Supabase Setup](#supabase-setup)
-   [Google OAuth Setup](#google-oauth-setup)
-   [Deployment](#deployment)
-   [Project Structure](#project-structure)
-   [Limitations and Future Scope](#limitations-and-future-scope)
-   [Sustainability Impact](#sustainability-impact)
-   [Contributing](#contributing)
-   [Acknowledgements](#acknowledgements)
-   [License](#license)

## Overview

Classrooms use electricity for lighting, fans, air conditioning,
projectors, computers, and other equipment. When these devices remain
active in empty or lightly occupied rooms, energy may be wasted and
operating costs can increase.

WattWise AI presents a digital approach to classroom energy awareness.
It provides a centralized interface where users can explore classroom
energy data, review alerts, inspect analytics, and generate reports. The
project was developed as a sustainability-focused prototype through the
Microsoft 1M1B Green Skills -- Applied AI for Climate Action program.

## Problem Statement

Classrooms can consume unnecessary electricity when electrical equipment
continues operating despite low or zero occupancy. Without a convenient
way to review classroom-level usage and unusual consumption patterns,
facility teams may find it difficult to identify opportunities to reduce
energy waste.

## Proposed Solution

WattWise AI provides a web-based classroom energy-monitoring experience
that brings together simulated energy and occupancy data, alerts,
analytics, reports, and energy-saving recommendations. It is designed to
demonstrate how data-driven monitoring can support more energy-conscious
campus operations.

## Key Features

-   **Energy dashboard:** View an at-a-glance overview of energy-related
    metrics and classroom activity.
-   **Classroom monitoring:** Review classroom-level information in a
    centralized interface.
-   **Occupancy-aware insights:** Explore how occupancy information can
    inform energy-use decisions.
-   **Energy-saving recommendations:** Display recommendations intended
    to help users identify possible ways to reduce unnecessary
    consumption.
-   **Alerts and anomaly awareness:** Surface potential unusual usage
    patterns and relevant alerts in the prototype workflow.
-   **Analytics and visualizations:** Explore energy-related trends and
    summaries through charts.
-   **Reports:** Generate and download energy and sustainability report
    PDFs.
-   **Authentication:** Sign in using Google OAuth through Supabase
    Auth.
-   **Profile settings:** Manage profile information and upload a
    profile image.
-   **Responsive interface:** Designed for use across desktop, tablet,
    and mobile screens.
-   **Cloud-hosted application:** The frontend is deployed on Vercel,
    with Supabase services used for authentication, database, and
    storage.

*Feature availability and data behavior depend on the current deployed
version. Sensor readings in the MVP are simulated rather than measured
from physical devices.*

## How It Works

1.  **Sign in:** The user authenticates using Google sign-in.
2.  **Review the dashboard:** The user sees the energy-monitoring
    overview.
3.  **Explore classrooms:** The user reviews classroom-level information
    and simulated telemetry.
4.  **Inspect insights:** Charts, alerts, and recommendations help
    illustrate potential energy-saving opportunities.
5.  **Generate reports:** The user can create downloadable PDF
    summaries.
6.  **Manage profile:** The user can update profile details and upload a
    profile image.

## Technology Stack

  Area                    Technology
  ----------------------- ---------------------------------
  Frontend                React
  Language                TypeScript
  Build tool              Vite
  Styling                 Tailwind CSS
  Charts                  Recharts
  Backend services        Supabase
  Database                Supabase PostgreSQL
  Authentication          Supabase Auth with Google OAuth
  File storage            Supabase Storage
  Hosting                 Vercel
  Telemetry for the MVP   Simulated IoT sensor data

## Architecture

The current prototype uses a frontend hosted on Vercel and Supabase for
managed backend services.

``` text
User
  |
  v
WattWise AI web application
(React + TypeScript + Vite)
  |
  +---- Supabase Auth ---- Google OAuth
  |
  +---- Supabase Database ---- Application data
  |
  +---- Supabase Storage ---- Profile images and stored files
  |
  +---- Simulated IoT telemetry ---- Dashboard, charts, alerts,
                                     recommendations and reports
```

### Planned hardware integration

A future version could ingest real readings from ESP32-based devices and
sensors. A potential extension could send sensor data through a secure
API or MQTT-based ingestion service, validate and store readings, and
then update the dashboard. This hardware integration is future scope and
is not claimed as currently implemented.

## Getting Started

### Prerequisites

-   Node.js and npm installed
-   Git installed
-   A Supabase project
-   A Google Cloud project if you want to configure Google OAuth locally

### 1. Clone the repository

``` bash
git clone https://github.com/alakhhawk47/WattWise-AI.git
cd WattWise-AI
```

If the repository uses a `frontend` directory for the application, move
into it:

``` bash
cd frontend
```

Run commands from the directory that contains the application's
`package.json`.

### 2. Install dependencies

``` bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the frontend application directory and add
the required Vite environment variables:

``` env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Use the actual Project URL and publishable/anon key from your own
Supabase project. Do not copy placeholder values literally.

**Security:** Never put a Supabase `service_role` key or any other
secret server-side credential in a Vite environment variable. Variables
prefixed with `VITE_` are exposed to the browser bundle. Keep privileged
keys in a trusted server-side environment only.

### 4. Start the development server

``` bash
npm run dev
```

Open the local URL printed by Vite in your terminal (usually
`http://localhost:5173`).

### 5. Build for production

``` bash
npm run build
```

To preview the production build locally, if supported by the project's
scripts:

``` bash
npm run preview
```

## Environment Variables

  -----------------------------------------------------------------------------
  Variable                            Purpose
  ----------------------------------- -----------------------------------------
  `VITE_SUPABASE_URL`                 The root URL of the Supabase project,
                                      such as
                                      `https://YOUR_PROJECT_REF.supabase.co`.
                                      Do not append `/rest/v1` or `/auth/v1`.

  `VITE_SUPABASE_ANON_KEY`            The browser-safe Supabase
                                      publishable/anon key used by the client.
  -----------------------------------------------------------------------------

Your project may use different variable names depending on the Supabase
client setup. Check the existing source code before renaming variables.
Do not commit `.env.local` or other files containing credentials.

## Supabase Setup

1.  Create or open your Supabase project.
2.  Copy the project's root URL and browser-safe publishable/anon key.
3.  Configure the environment variables above.
4.  Apply the SQL migration files included in the repository, if
    present, using the Supabase SQL Editor or the project's migration
    workflow.
5.  Confirm that the application's required tables exist. The WattWise
    AI schema has included tables such as `classrooms`, `alerts`,
    `ai_recommendations`, `reports`, and `profiles`.
6.  Configure Row Level Security (RLS) and policies so authenticated
    users can access only the records they are authorized to use.
7.  Create the storage buckets required by the application, including
    `avatars` and `reports` if these features are enabled.
8.  Configure storage policies according to the intended access model.
    Public profile-image URLs should only be used if the bucket is
    deliberately public; reports containing private information should
    use private storage and authorized access.
9.  Test authentication, profile image uploads, report generation, and
    database access after setup.

Exact schema, policy, and bucket requirements should be confirmed
against the migration files and current application code. Never expose
private service-role credentials in the frontend.

## Google OAuth Setup

To enable Google sign-in:

1.  Configure Google as an authentication provider in Supabase.
2.  Set up the required OAuth credentials in Google Cloud Console.
3.  Add the correct authorized redirect URI shown by Supabase to the
    Google OAuth configuration.
4.  In Supabase Authentication URL Configuration, set the correct local
    and production site URLs and redirect URLs.
5.  Ensure the deployed Vercel domain is included in the allowed
    redirect URLs.
6.  Test both sign-in and sign-out in the local and deployed
    applications.

Do not guess the redirect URI; copy the exact value shown in your
Supabase provider settings.

## Deployment

### Frontend on Vercel

1.  Import the GitHub repository into Vercel.
2.  Set the Root Directory to the directory containing the frontend's
    `package.json` (for this project, it may be `frontend`).
3.  Configure the required environment variables in Vercel for
    Development, Preview, and Production as appropriate.
4.  Deploy the project.
5.  If using React Router with client-side routes, ensure the Vercel
    configuration includes an appropriate single-page-app rewrite in the
    deployed frontend directory.
6.  After changing environment variables, redeploy so the production
    build receives the updated values.

### Post-deployment checks

-   Open the live homepage.
-   Test Google sign-in and sign-out.
-   Visit the dashboard and other authenticated pages.
-   Refresh nested routes directly to verify routing works.
-   Test charts, reports, and PDF downloads.
-   Test profile editing and image upload.
-   Check mobile and tablet layouts.
-   Verify that the Supabase project is active and that its URL matches
    the deployed environment variables.

## Project Structure

The exact structure may evolve, but the repository is organized around a
frontend application and Supabase configuration. A typical layout is:

``` text
WattWise-AI/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── ...
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── public/
│   ├── package.json
│   └── vercel.json
├── supabase/
│   └── migrations/
└── README.md
```

This is an illustrative structure. Refer to the actual repository for
the current file and directory names.

## Limitations and Future Scope

WattWise AI is a prototype intended to demonstrate a possible
sustainability workflow. The current MVP uses simulated IoT telemetry;
it does not currently verify real energy consumption from installed
physical sensors.

Possible future improvements include:

-   Integration with ESP32-based energy and occupancy sensors.
-   Secure ingestion of real-time telemetry.
-   MQTT or another suitable messaging layer for device communication.
-   Historical energy analysis and configurable anomaly thresholds.
-   Forecasting energy consumption using validated machine-learning
    models.
-   More detailed carbon-emissions estimates using documented regional
    emission factors.
-   Role-based access for students, faculty, and facility
    administrators.
-   Campus-level comparisons and configurable energy-saving targets.
-   Automated report scheduling and notification integrations.
-   Accessibility, performance, and security testing with real users.

These items are potential future enhancements, not claims that they are
already implemented.

## Sustainability Impact

WattWise AI aims to make classroom energy usage easier to understand and
to highlight opportunities for more responsible electricity use. By
combining monitoring, alerts, visual analytics, and recommendations, the
prototype demonstrates how digital tools could support sustainability
initiatives on campus.

Actual electricity savings and carbon reductions have not been measured
by this simulated-data prototype. Quantified impact should only be
reported after collecting reliable real-world measurements and comparing
them against an appropriate baseline.

## Contributing

Suggestions and improvements are welcome.

1.  Fork the repository.

2.  Create a feature branch:

    ``` bash
    git checkout -b feature/your-feature
    ```

3.  Make and test your changes.

4.  Commit your work:

    ``` bash
    git commit -m "Describe your change"
    ```

5.  Push your branch and open a pull request.

Please do not commit API secrets, private user data, or production
credentials.

## Acknowledgements

Developed as a sustainability-focused project during the **Microsoft
1M1B Green Skills -- Applied AI for Climate Action** program.

Thanks to the program team and mentors for the learning opportunity and
for encouraging technology-led solutions to real-world sustainability
challenges.

## License

No license has been specified in this repository by this README. Unless
a license file is added, reuse and redistribution are subject to the
repository owner's rights. Add a suitable open-source license if you
intend to permit reuse.
