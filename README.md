# Clinic Companion

I am a dentist building a practice management web app for my single clinic. I am using React and Tailwind CSS. I already have a Supabase database set up with the following 8 tables: clinic_staff, patients, treatments, appointments, invoices, clinical_records, medicines, and prescriptions.

Please build a modern, clean dashboard for my clinic with a sidebar navigation.

Dashboard Home: Show a summary of today's appointments and quick stats.

Calendar/Appointments Page: A view to schedule and manage patient visits.

Patients Page: A table to search, add, and view patient demographics and medical history.

Billing/Invoices Page: A place to generate bills by selecting a patient, appointment, and treatments from the catalog.

The app needs a login screen. Please set up the Supabase connection so I can plug in my URL and Anon Key. I need the UI to respect two roles: 'dentist' and 'receptionist'. The receptionist should not be able to view or edit the master 'treatments' price list or 'medicines' catalog. Start by building the login screen and the main layout shell.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://clinic-sparkle-41.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/492c5f6e-d87d-4a8c-a7fe-4e9c945f33e5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
