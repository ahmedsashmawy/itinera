German International University 

Faculty of Informatics and Computer Science 

Dr. Nada Sharaf 

TA. Rahma Amin 

TA. Menna Singergy 

TA. Hassan Osama 

TA. Moamen Atia 

TA. Amr Samir 

TA. Amir Haytham 

TA. Mohamed Yasser 

TA. Donia Ali 

TA. Mohamed ElMaadawy 

Software Project I, Winter 2026 Travel Planning and Booking Platform Project Description 

Note: Changes made to the pdf are highlighted in yellow.

> **Working copy, not the authority.** This Markdown is a text conversion of `Project Description.pdf`. The official `Requirements.xlsx` is authoritative for every individual requirement (section 14); `docs/api/endpoints.csv` is the contract table for paths, owners and classes, and `docs/api-conventions.md` fixes request and response shapes. Where this file is thinner than the workbook, the workbook wins. The five details the conversion drops are restored in section 6 and marked *from the workbook*. 

## 1 Project Overview

The goal of this project is to design and implement a complete web-based Travel Planning and Booking Platform that integrates flight booking, hotel booking, itinerary planning, budgeting, and travel-content sharing into one coherent system. 

The platform serves multiple types of users. Travelers can search for flights and hotels, make and manage bookings, construct day-by-day itineraries, calculate trip budgets, publish itineraries, and share travel experiences through blog posts. 

Airline and hotel moderators manage the inventory and policies of their assigned providers, while administrators supervise accounts, moderators, bookings, and community content. 

The final application must demonstrate a well-designed data model, role-based authorization, ownership restrictions, consistent booking and availability information, and integration between the backend and frontend. 

## 1.1 Technology Stack and MVC Architecture

The project must follow the Model–View–Controller (MVC) architectural pattern using the following technologies: 

• Model – MongoDB Atlas and NestJS: MongoDB Atlas stores the application data. NestJS schemas/models represent domain entities, while services implement business logic, validation, and database operations. 

• View – Next.js: Next.js (React and TypeScript) provides the frontend interface, including public pages, booking workflows, itinerary editors, and role-specific dashboards. 

• Controller – NestJS: NestJS controllers receive HTTP requests, validate incoming data through the application’s validation mechanisms, invoke the appropriate services, and return REST API responses. 

The application consists of one NestJS backend, one Next.js frontend, and one shared MongoDB Atlas database. 

Backend functionality must be organized into feature-based modules, such as Authentication, Flights, Hotels, Payments, Itineraries, Blog, and Administration. 

## 2 Official Requirements and User Stories

The detailed functional requirements, user stories, and acceptance criteria are provided in the oficial Excel requirements sheet. 

The Excel sheet is considered an integral and authoritative part of this project description. 

## Project Requirements and User Stories

Each requirement has a unique identifier, such as ACC-01, FLT-11, HTL-16, PAY-01, ITN-21, and BLG-01. 

These identifiers should be referenced in relevant GitHub issues, pull requests, commit messages, and API documentation to maintain traceability. 

The oficial workbook distinguishes between mandatory requirements and optional bonus requirements. 

Teams must prioritize mandatory requirements. Optional features must not replace required functionality. 

## 3 Project Objectives

By completing this project, students should demonstrate their ability to: 

• analyze requirements and translate them into an MVC-based full-stack application; 

• design appropriate MongoDB schemas and model relationships between domain entities; 

• design and implement RESTful APIs using NestJS; 

• implement authentication, authorization, ownership checks, and role-based access control; 

• implement searching, filtering, sorting, pagination, and server-side validation; 

• handle booking availability, inventory holds, and concurrency-sensitive operations; 

• implement provider policies, payments, cancellations, and refunds; 

• integrate booking functionality with itinerary planning and budgeting; 

• develop responsive frontend interfaces using Next.js; 

• implement community and moderation functionality; 

• collaborate using a professional Git/GitHub workflow. 

## 4 System Actors and Roles

<table><tr><td>Actor</td><td>Role and Responsibilities</td></tr><tr><td>Guest</td><td>An unauthenticated visitor who may search flights and hotels, inspect available options, and browse public blog posts and itineraries. Restricted actions require authentication.</td></tr><tr><td>Registered User</td><td>A traveler who manages a profile, books flights and hotels, manages bookings, creates itineraries and budgets, publishes or clones public itineraries, creates blog posts, comments, likes, submits eligible hotel reviews, and reports inappropriate content.</td></tr><tr><td>Administrator</td><td>Manages platform accounts, creates moderator accounts, suspends/reactivates users and moderators, inspects bookings, handles reports, moderates content, and reviews audit logs.</td></tr><tr><td>Airline Moderator</td><td>Manages exactly one assigned airline, including its profile, flights, cabin inventory, prices, baggage rules, cancellation policies, and booking information.</td></tr><tr><td>Hotel Moderator</td><td>Manages exactly one assigned hotel, including its profile, rooms, availability, prices, policies, and reservations.</td></tr><tr><td>System / Automated Services</td><td>Handles payment confirmation, inventory-hold expiry, notifications, exchange-rate retrieval, booking-state updates, and audit logging.</td></tr></table>

## 5 Core Domain Entities

Students must design suitable MongoDB schemas and correctly represent relationships between entities. 

Embedded documents may be used for bounded, parent-owned data, while references may be used for shared or independently changing data. 

The following table summarizes the main domain entities. Students may introduce additional supporting entities when technically justified. 

<table><tr><td>Domain</td><td>Entities and Relationships</td></tr><tr><td>Accounts and Roles</td><td>User Account, Moderator Assignment. Users store authentication credentials, profile information, roles, preferences, and account status. Moderator assignments restrict management to one provider.</td></tr><tr><td>Flights</td><td>Airline, Airport, Flight, Cabin Inventory, Airline Policy. Each flight belongs to an airline, references departure and arrival airports, and contains cabin capacity, pricing, status, and applicable policies.</td></tr><tr><td>Flight Bookings</td><td>Flight Booking, Passenger. Bookings belong to users and contain selected flights, passengers, baggage, agreed prices, booking references, payment information, and booking states.</td></tr><tr><td>Hotels</td><td>Hotel, Room, Room Availability, Hotel Policy. Hotels contain individually bookable rooms with occupancy, pricing, availability, blocked dates, and provider policies.</td></tr><tr><td>Hotel Bookings</td><td>Hotel Booking, Review. Reservations belong to users, reference selected rooms and stay dates, and record booking/payment states. Eligible completed reservations may receive reviews.</td></tr><tr><td>Payments</td><td>Payment, Refund. Payment and refund records reference bookings and store amounts, transaction identifiers, states, timestamps, and applicable policy information.</td></tr><tr><td>Itineraries</td><td>Itinerary, Itinerary Day, Activity, Budget Entry, Transport Cost, Exchange Rate. Itineraries contain ordered days, cities, activities, budget information, and transport costs. Public clones preserve attribution.</td></tr><tr><td>Community</td><td>Blog Post, Comment, Like, Tag. Posts belong to authors and support draft/published states, comments, likes, searchable tags, and media.</td></tr></table>

## 5.1 Reference Data and Database Seeding

To ensure consistency across all teams, all teams must initialize their MongoDB database using the provided reference datasets for countries, cities, airports, and attractions. 

Each airport includes its IANA time zone in Airports.csv, and the supported currencies are the currency codes listed in the Countries.csv 

The reference datasets are available at: 

## Oficial Reference Datasets

Important: The provided datasets will be used during the final project evaluation. Therefore, all teams must ensure that their application supports the same reference records and identifiers. 

## 6 Functional Scope

This section summarizes the main functionality. The oficial requirements sheet defines the exact business rules, limits, and acceptance criteria. 

## 6.1 Accounts and Administration

The system must support user registration, authentication, logout, password changes, profile management, and account deactivation according to the requirements. 

Account email addresses must be unique. Authentication must enforce the required password rules, failed login lockout, session expiry, and account status. A registered user, admin or moderator logs in with email and password and lands on their role's home page; a failure shows the generic "invalid email or password" message, and a suspended account sees the "account suspended" message (*ACC-04, from the workbook*). 

Role-based authorization is mandatory. Users must not access another user’s private bookings or itineraries. 

Airline and hotel moderators may manage only their assigned provider. 

Administrators create a hotel or airline moderator account with a name, email and role, bound to exactly one hotel or airline, and set its temporary password; the moderator must change it on first login (*ACC-13, from the workbook*). Administrators also manage account status, inspect platform bookings, and moderate reported content. 

Administrator accounts must be seeded; administrator self-registration is not permitted. 

Admin-assisted password reset is mandatory. Email verification and email-based forgotten-password recovery are optional bonus features. 

## 6.2 Flights

Airline moderators manage airline profiles, flights, cabin categories, prices, baggage allowances, extrabaggage rules, cancellation policies, schedule modifications, and flight cancellations. They also view each flight's bookings (reference, passenger names, cabin, seats and Confirmed or Cancelled status), the seats remaining per cabin category, and view or export the passenger list as CSV (*FLT-29, from the workbook*). 

Guests and registered users can search for one-way and round-trip flights by route, travel dates, passenger types/counts, and cabin class. 

Search results must support the required filtering and sorting options. 

Registered users enter passenger and baggage details, review the booking summary, accept applicable policies, and proceed to payment. 

Flight inventory must be protected through concurrency-safe temporary holds. Holds expire after the period specified in the requirements sheet, releasing unused inventory. 

After successful payment the booking becomes confirmed, the held seats become booked seats, the user sees a confirmation page with a unique booking reference and a downloadable PDF e-ticket, and an in-app notification carries the booking details (*FLT-23, from the workbook*). 

Users can inspect their bookings and cancel eligible reservations according to airline policies. 

Flight booking changes and seat selection are optional bonuses. 

## 6.3 Hotels

Hotel moderators manage hotel profiles, individually bookable rooms, availability, pricing, blocked dates, check-in/check-out times, cancellation policies, and reservations. 

Guests and registered users search hotels by destination, dates, and guest count, with filtering and sorting. Registered users can inspect available rooms, select one or more rooms in the same hotel, review the total price and policies, and proceed to payment. 

The backend must protect room inventory against concurrent reservations and overlapping bookings. 

When multiple rooms are selected, the reservation must be handled consistently as one operation. 

Users can inspect and cancel eligible reservations. 

After a completed stay, users may submit reviews according to the eligibility rules in the requirements sheet. 

Hotel moderator replies to reviews are optional bonuses. 

## 6.4 Payments and Refunds

Flight and hotel payments must use Stripe test mode. 

The backend must verify payment outcomes before confirming bookings. 

Provider policies must be displayed and accepted before payment, and acceptance must be recorded. 

Failed or expired payments must leave bookings unconfirmed and release inventory when required. 

Cancellation and refund calculations must follow the policy applicable to the booking. 

Users must be able to inspect payment and refund status. 

The application must not store raw card information: only the Stripe payment ID, amount, currency and status are stored (*PAY-01, from the workbook*). All flight and hotel prices, payments and refunds use a single platform currency (*PAY-04, from the workbook*). A failed payment leaves the hold alive so the user can retry until it expires, and when the hold expires the PaymentIntent is cancelled (*PAY-01, from the workbook*). 

## 6.5 Itinerary Planning and Budgeting

Registered users create itineraries containing titles, countries, start dates, ordered days, cities, activities, images, and budget entries. 

Itinerary dates are derived from the start date and the order of days. 

Adding, deleting, or reordering days must update day numbering, dates, city grouping, and budget calculations consistently. 

Budget entries cover food, accommodation, local transportation, and activities, with separate intercity transportation costs. 

Budget totals must support currency conversion using exchange rates retrieved from FXRatesAPI. 

Students must integrate FXRatesAPI through the NestJS backend to retrieve exchange rates and convert itinerary budget amounts into the user’s selected display currency. 

The system must handle invalid currency codes, unavailable exchange rates, and API request failures. API credentials, if required, must be stored securely and must not be exposed to the frontend. 

Itineraries may be public or private. Private itineraries are accessible only to their owners. 

Public itineraries can be searched and viewed by others. A registered user may clone a public itinerary into an independent private copy that preserves attribution. 

Flight and hotel searches must be reusable from the itinerary context where required. 

Attaching confirmed bookings to itineraries and exporting itineraries as PDF are optional bonuses. 

## 6.6 Blog and Community

Registered users can create blog posts in Draft or Published status. 

Published posts are publicly accessible and support searching, tags, author pages, comments, and likes. 

Authors may edit or delete their own posts. Users may manage their own comments. 

A user may like a particular post at most once. 

Users may report supported content. Administrators review reports and may dismiss them, hide content, or delete inappropriate content. 

Important moderation actions must be auditable. 

## 6.7 Shared System Behavior

The platform must implement: 

• server-side validation and consistent error responses; 

• filtering, sorting, and pagination; 

• appropriate image-upload validation; 

• mandatory in-app notifications; 

• administrative audit logging; 

• correct handling of airport time zones; 

• confirmation before destructive actions; 

• meaningful loading, error, and empty states. 

Email notifications are optional bonuses. 

## 7 Development Milestones

The project is divided into two major milestones. Each milestone must produce a demonstrable, reviewable version of the application 

## 7.1 Milestone 1: Backend & API - Deadline (20/11)

Milestone 1 focuses on the NestJS backend and MongoDB data layer. 

By the end of this milestone, teams must: 

• design and implement MongoDB schemas; 

• organize backend functionality into NestJS modules, controllers, services, and models; 

• implement authentication and authorization; 

• implement the required REST API; 

• enforce booking and inventory consistency; 

• implement payment, cancellation, and refund business logic; 

• implement itinerary, blog, and moderation logic; 

• provide server-side validation and error handling; 

• document and demonstrate APIs through Swagger UI. 

A frontend is not required for Milestone 1. 

## 7.2 Milestone 2: Frontend & Integration - Deadline (11/12)

Milestone 2 focuses on implementing the Next.js frontend and integrating it with the completed backend. 

The frontend must provide: 

• responsive public and authenticated pages; 

• registration, login, and profile management; 

• flight and hotel search and booking workflows; 

• payment and cancellation interfaces; 

• itinerary creation, editing, budgeting, and sharing; 

• blog and community interfaces; 

• airline and hotel moderator dashboards; 

• administrator management and moderation interfaces; 

• appropriate loading, error, and confirmation states. 

Frontend validation and route protection must not replace backend validation and authorization. 

## 7.3 Optional Cloud Deployment Bonus

Deploying the complete application to any cloud-based platform is considered an optional bonus. 

To qualify for this bonus, students must deploy both the frontend and backend and ensure that the application is fully functional in the deployed environment. 

Important: Teams applying for this bonus will be evaluated exclusively on the deployed version of their application. The locally running version will not be considered when evaluating the deployment bonus. 

## 8 Milestone 1: Required Backend API and DB Setup

The following endpoints represent the expected API coverage. 

Students may introduce additional endpoints when justified. Endpoint names may difer slightly, provided the API remains RESTful, consistent, documented, and capable of satisfying the oficial requirements. Endpoints corresponding to optional features are marked Optional. 

## 8.1 Authentication and Accounts

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/auth/register</td><td>ACC-01</td></tr><tr><td>GET</td><td>/api/auth/verify-email</td><td>ACC-02 (Optional)</td></tr><tr><td>POST</td><td>/api/auth/login</td><td>ACC-04, ACC-05</td></tr><tr><td>POST</td><td>/api/auth/logout</td><td>ACC-06</td></tr><tr><td>POST</td><td>/api/auth/forgot-password</td><td>ACC-07 (Optional)</td></tr><tr><td>POST</td><td>/api/auth/reset-password</td><td>ACC-07 (Optional)</td></tr><tr><td>POST</td><td>/api/admin/users/:id/reset-password</td><td>ACC-07a</td></tr><tr><td>PATCH</td><td>/api/auth/change-password</td><td>ACC-08</td></tr><tr><td>GET</td><td>/api/auth/me</td><td>ACC-04, ACC-19</td></tr><tr><td>GET</td><td>/api/users/me</td><td>ACC-11</td></tr><tr><td>PATCH</td><td>/api/users/me</td><td>ACC-09</td></tr><tr><td>DELETE</td><td>/api/users/me</td><td>ACC-12</td></tr></table>

Authentication must enforce session expiry, account suspension, ownership, and role-based authorization. Authentication tokens must not be stored in browser-accessible localStorage or sessionStorage. Use secure httpOnly cookies. 

## 8.2 Administration

<table><tr><td>Method</td><td colspan="2">Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td colspan="2">/api/admin/moderators</td><td>ACC-13</td></tr><tr><td>GET</td><td colspan="2">/api/admin/accounts</td><td>ACC-14</td></tr><tr><td>PATCH</td><td colspan="2">/api/admin/accounts/:id/suspend</td><td>ACC-15, ACC-16</td></tr><tr><td>PATCH</td><td colspan="2">/api/admin/accounts/:id/reactivate</td><td>ACC-15, ACC-16</td></tr><tr><td>PATCH</td><td colspan="2">/api/admin/providers/:type/:id/deactivate</td><td>ACC-15</td></tr><tr><td>PATCH</td><td colspan="2">/api/admin/providers/:type/:id/reactivate</td><td>ACC-15</td></tr><tr><td>GET</td><td colspan="2">/api/admin/bookings</td><td>ACC-17</td></tr><tr><td>GET</td><td colspan="2">/api/admin/reports</td><td>GEN-09, GEN-10</td></tr><tr><td>PATCH</td><td colspan="2">/api/admin/reports/:id</td><td>GEN-10</td></tr><tr><td>DELETE</td><td colspan="2">/api/admin/content/:type/:id</td><td>GEN-10</td></tr><tr><td>GET</td><td colspan="2">/api/admin/audit-logs</td><td>GEN-07</td></tr></table>

Here, :type is hotel or airline. Deactivating a provider is separate from suspending its moderator account: a deactivated hotel or airline is hidden from search and cannot be booked, while its existing Confirmed bookings remain valid. Affected parties must receive an in-app notification. 

## 8.3 Airlines, Flights, and Flight Inventory

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/airlines</td><td>FLT-01</td></tr><tr><td>GET</td><td>/api/airlines/:id</td><td>FLT-01</td></tr><tr><td>PATCH</td><td>/api/airlines/:id</td><td>FLT-01</td></tr><tr><td>GET</td><td>/api/airports</td><td>FLT-02</td></tr><tr><td>POST</td><td>/api/flights</td><td>FLT-03</td></tr><tr><td>GET</td><td>/api/flights/search</td><td>FLT-11, FLT-12, FLT-15</td></tr><tr><td>GET</td><td>/api/flights/:id</td><td>FLT-17</td></tr><tr><td>PATCH</td><td>/api/flights/:id</td><td>FLT-05</td></tr><tr><td>POST</td><td>/api/flights/:id/cancel</td><td>FLT-06</td></tr><tr><td>POST</td><td>/api/flights/:id/cabins</td><td>FLT-04</td></tr><tr><td>PATCH</td><td>/api/flights/:id/cabins/:cabinId</td><td>FLT-04, FLT-05</td></tr><tr><td>PUT</td><td>/api/airlines/:id/baggage-policy</td><td>FLT-04, FLT-08</td></tr><tr><td>PUT</td><td>/api/airlines/:id/cancellation-policy</td><td>FLT-09</td></tr><tr><td>GET</td><td>/api/flights/:id/bookings</td><td>FLT-29</td></tr><tr><td>GET</td><td>/api/flights/:id/passengers/export</td><td>FLT-29</td></tr></table>

Flight search must support the required one-way and round-trip parameters, passenger counts/types, cabin classes, price filtering, and sorting. 

## 8.4 Flight Booking

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/flight-bookings/hold</td><td>FLT-22</td></tr><tr><td>POST</td><td>/api/flight-bookings</td><td>FLT-19, FLT-21</td></tr><tr><td>GET</td><td>/api/flight-bookings</td><td>FLT-25</td></tr><tr><td>GET</td><td>/api/flight-bookings/:id</td><td>FLT-25</td></tr><tr><td>POST</td><td>/api/flight-bookings/:id/cancel</td><td>FLT-26</td></tr><tr><td>PATCH</td><td>/api/flight-bookings/:id/change-flight</td><td>FLT-27 (Optional)</td></tr><tr><td>GET</td><td>/api/flight-bookings/:id/e-ticket</td><td>FLT-23</td></tr><tr><td>PATCH</td><td>/api/flight-bookings/:id/seat</td><td>FLT-28 (Optional)</td></tr></table>

The backend must ensure that concurrent booking requests cannot reserve more seats than the available inventory. 

Inventory holds must expire and release capacity according to the oficial requirements. 

## 8.5 Hotels and Rooms

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/hotels</td><td>HTL-01</td></tr><tr><td>GET</td><td>/api/hotels/search</td><td>HTL-11, HTL-12</td></tr><tr><td>GET</td><td>/api/hotels/:id</td><td>HTL-02</td></tr><tr><td>PATCH</td><td>/api/hotels/:id</td><td>HTL-01</td></tr><tr><td>POST</td><td>/api/hotels/:id/rooms</td><td>HTL-03</td></tr><tr><td>PATCH</td><td>/api/hotels/:id/rooms/:roomId</td><td>HTL-05</td></tr><tr><td>DELETE</td><td>/api/hotels/:id/rooms/:roomId</td><td>HTL-06</td></tr><tr><td>GET</td><td>/api/hotels/:id/rooms/available</td><td>HTL-15</td></tr><tr><td>POST</td><td>/api/hotels/:id/rooms/:roomId/availability</td><td>HTL-04</td></tr><tr><td>PATCH</td><td>/api/hotels/:id/rooms/:roomId/availability</td><td>HTL-05, HTL-06</td></tr><tr><td>GET</td><td>/api/hotels/:id/availability</td><td>HTL-08</td></tr><tr><td>PUT</td><td>/api/hotels/:id/policies</td><td>HTL-09, HTL-10</td></tr><tr><td>GET</td><td>/api/hotels/:id/reservations</td><td>HTL-22</td></tr></table>

## 8.6 Hotel Booking and Reviews

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/hotel-bookings</td><td>HTL-16, HTL-18</td></tr><tr><td>GET</td><td>/api/hotel-bookings</td><td>HTL-20</td></tr><tr><td>GET</td><td>/api/hotel-bookings/:id</td><td>HTL-20</td></tr><tr><td>POST</td><td>/api/hotel-bookings/:id/cancel</td><td>HTL-21</td></tr><tr><td>POST</td><td>/api/hotel-bookings/:id/review</td><td>HTL-23</td></tr><tr><td>PATCH</td><td>/api/reviews/:id</td><td>HTL-23</td></tr><tr><td>DELETE</td><td>/api/reviews/:id</td><td>HTL-23</td></tr><tr><td>GET</td><td>/api/hotels/:id/reviews</td><td>HTL-24</td></tr><tr><td>POST</td><td>/api/reviews/:id/reply</td><td>HTL-26 (Optional)</td></tr></table>

Hotel bookings must be concurrency-safe. The system must prevent overlapping reservations from consuming the same room inventory. 

## 8.7 Payments and Refunds

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>GET</td><td>/api/bookings/:type/:id/policies</td><td>PAY-02</td></tr><tr><td>POST</td><td>/api/bookings/:type/:id/accept-policies</td><td>PAY-02</td></tr><tr><td>POST</td><td>/api/payments</td><td>PAY-01</td></tr><tr><td>POST</td><td>/api/payments/:id/retry</td><td>PAY-01</td></tr><tr><td>GET</td><td>/api/payments/:id</td><td>PAY-01</td></tr><tr><td>POST</td><td>/api/payments/webhook</td><td>PAY-01</td></tr><tr><td>GET</td><td>/api/refunds/:id</td><td>PAY-03</td></tr></table>

Policy acceptance must be stored with a timestamp. The backend must not confirm a booking before successful payment verification. 

## 8.8 Itineraries

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/itineraries</td><td>ITN-01</td></tr><tr><td>GET</td><td>/api/itineraries</td><td>ITN-03</td></tr><tr><td>GET</td><td>/api/itineraries/:id</td><td>ITN-03</td></tr><tr><td>PATCH</td><td>/api/itineraries/:id</td><td>ITN-01, ITN-20</td></tr><tr><td>DELETE</td><td>/api/itineraries/:id</td><td>ITN-01</td></tr><tr><td>POST</td><td>/api/itineraries/:id/days</td><td>ITN-05</td></tr><tr><td>PATCH</td><td>/api/itineraries/:id/days/:dayId</td><td>ITN-05</td></tr><tr><td>DELETE</td><td>/api/itineraries/:id/days/:dayId</td><td>ITN-07</td></tr><tr><td>PATCH</td><td>/api/itineraries/:id/days/reorder</td><td>ITN-08</td></tr><tr><td>POST</td><td>/api/itineraries/:id/days/:dayId/activities</td><td>ITN-10</td></tr><tr><td>PATCH</td><td>/api/activities/:id</td><td>ITN-10</td></tr><tr><td>DELETE</td><td>/api/activities/:id</td><td>ITN-10</td></tr><tr><td>POST</td><td>/api/activities/:id/images</td><td>ITN-12, GEN-08</td></tr><tr><td>DELETE</td><td>/api/activities/:id/images/:imageId</td><td>ITN-12</td></tr><tr><td>POST</td><td>/api/itineraries/:id/days/:dayId/budgets</td><td>ITN-14</td></tr><tr><td>PATCH</td><td>/api/budgets/:id</td><td>ITN-14</td></tr><tr><td>DELETE</td><td>/api/budgets/:id</td><td>ITN-14</td></tr><tr><td>POST</td><td>/api/itineraries/:id/transport-costs</td><td>ITN-16</td></tr><tr><td>PATCH</td><td>/api/transport-costs/:id</td><td>ITN-16</td></tr><tr><td>DELETE</td><td>/api/transport-costs/:id</td><td>ITN-16</td></tr><tr><td>GET</td><td>/api/itineraries/:id/budget-summary</td><td>ITN-14, ITN-18</td></tr><tr><td>GET</td><td>/api/itineraries/public/search</td><td>ITN-20, ITN-21</td></tr><tr><td>GET</td><td>/api/itineraries/public/:id</td><td>ITN-21</td></tr><tr><td>POST</td><td>/api/itineraries/:id/clone</td><td>ITN-21</td></tr><tr><td>GET</td><td>/api/itineraries/:id/hotels</td><td>ITN-25</td></tr><tr><td>GET</td><td>/api/itineraries/:id/flights</td><td>ITN-26</td></tr><tr><td>POST</td><td>/api/itineraries/:id/bookings</td><td>ITN-27 (Optional)</td></tr><tr><td>GET</td><td>/api/itineraries/:id/pdf</td><td>ITN-28 (Optional)</td></tr></table>

Private itinerary endpoints must enforce ownership checks. Client-side route protection alone is insuficient. 

## 8.9 Blog

<table><tr><td>Method</td><td>Endpoint</td><td>Requirement</td></tr><tr><td>POST</td><td>/api/posts</td><td>BLG-01</td></tr><tr><td>GET</td><td>/api/posts</td><td>BLG-02, BLG-09</td></tr><tr><td>GET</td><td>/api/posts/:id</td><td>BLG-02</td></tr><tr><td>GET</td><td>/api/posts/mine</td><td>BLG-03</td></tr><tr><td>PATCH</td><td>/api/posts/:id</td><td>BLG-04, BLG-08</td></tr><tr><td>DELETE</td><td>/api/posts/:id</td><td>BLG-04</td></tr><tr><td>POST</td><td>/api/posts/:id/comments</td><td>BLG-05</td></tr><tr><td>PATCH</td><td>/api/comments/:id</td><td>BLG-07</td></tr><tr><td>DELETE</td><td>/api/comments/:id</td><td>BLG-07</td></tr><tr><td>POST</td><td>/api/posts/:id/like</td><td>BLG-06</td></tr><tr><td>DELETE</td><td>/api/posts/:id/like</td><td>BLG-06</td></tr><tr><td>POST</td><td>/api/posts/:id/images</td><td>BLG-10, GEN-08</td></tr><tr><td>DELETE</td><td>/api/posts/:id/images/:imageId</td><td>BLG-10</td></tr><tr><td>GET</td><td>/api/tags/:tag/posts</td><td>BLG-08</td></tr><tr><td>GET</td><td>/api/authors/:id</td><td>BLG-12</td></tr><tr><td>PATCH</td><td>/api/posts/:id/itinerary</td><td>BLG-13 (Optional)</td></tr></table>

## 8.10 Supporting Services

The backend must also implement the required operations for content reporting, media uploads, notifications, exchange-rate retrieval, and administrative audit records. 

These services may expose additional REST endpoints as needed to satisfy the oficial requirements. 

## 8.11 MongoDB Setup

Each team must use a shared MongoDB Atlas database. 

The team leader is responsible for creating and configuring the database and securely providing the connection string to the rest of the team. 

Each team member must store the connection string in a local .env file: 

MONGODB\_URI=<team-mongodb-atlas-connection-string> 

All team members must connect their local NestJS backend to the same shared database. 

The .env file must be added to .gitignore. 

Teams should include an .env.example documenting required environment variable names without exposing credentials. 

## 9 Next.js Rendering Requirements

Students are expected to understand that diferent pages have diferent rendering requirements. The entire application should not use a single rendering strategy. 

The following table provides recommended approaches. 

<table><tr><td>Page / Feature</td><td>Suggested Strategy</td></tr><tr><td>Published Blog Post</td><td>ISR / Static Rendering</td></tr><tr><td>Blog Listing / Search</td><td>Dynamic SSR</td></tr><tr><td>Public Author Page</td><td>ISR / Static Rendering</td></tr><tr><td>Blog Editor / Drafts</td><td>Dynamic SSR + Client Components</td></tr><tr><td>Likes and Comments</td><td>Client Components</td></tr><tr><td>Public Itinerary Detail</td><td>ISR / Static Rendering</td></tr><tr><td>Public Itinerary Search</td><td>Dynamic SSR</td></tr><tr><td>Private Itinerary Detail</td><td>Dynamic SSR</td></tr><tr><td>Itinerary Editor</td><td>Dynamic SSR + Client Components</td></tr><tr><td>User Booking Pages</td><td>Dynamic SSR</td></tr><tr><td>Flight / Hotel Search</td><td>Dynamic SSR</td></tr><tr><td>Admin / Moderator Dashboards</td><td>Dynamic SSR</td></tr></table>

```txt
Students must justify their rendering decisions during evaluation. 
```

In the Next.js App Router, Client Components should be introduced where browser-side interactivity is required. 

Public pages should include appropriate metadata for SEO where applicable. 

## 10 Git and GitHub Development Workflow

All teams must use GitHub throughout development. 

Uploading the entire project only at the end of the semester is not acceptable. 

## 10.1 Repository Structure

A recommended repository structure is: 

```shell
project-root/
|
| -- backend/
| -- frontend/
| -- docs/
|    | -- requirements/
|    '-- api/
|
| -- AI_PROMPTS.txt
| -- README.md
| -- .env.example
| -- .gitignore
' -- ... 
```

## 10.2 Main Branches

The repository should contain two long-lived branches: 

• main: stable milestone/release versions. 

• develop: integration branch for completed work. 

Students must not develop features directly on main. 

## 10.3 Feature Branches

New work must be implemented on short-lived branches created from the latest develop branch. Recommended conventions include: 

```txt
feature/<requirement-id>-<description>
fix/<requirement-id>-<description>
refactor/<description>
docs/<description>

Examples:
feature/ACC-01-user-registration
feature/FLT-11-flight-search
feature/HTL-16-hotel-booking
fix/FLT-22-seat-hold-race-condition 
```

Each feature branch should contain a coherent unit of work. 

## 10.4 Typical Development Flow

For a new feature: 

```txt
git checkout develop
git pull origin develop 
```

```txt
git checkout -b feature/FLT-11-flight-search 
```

# Implement the feature

```batch
git add .
git commit -m "feat(flights): implement search" 
```

```batch
git push -u origin feature/FLT-11-flight-search 
```

The student then opens a pull request: 

```txt
feature/FLT-11-flight-search --> develop 
```

After review and approval, the feature is merged. 

At milestone release: 

```txt
develop ---> main 
```

## 10.5 Pull Request Regulations

Each pull request should: 

• have a meaningful title and description; 

• reference relevant requirement IDs; 

• contain only related changes; 

• avoid committing secrets or environment files; 

• be reviewed by the team leader; 

• resolve important review comments before merging. 

## 10.6 Commit Message Convention

Students should use meaningful commit messages. Conventional Commit style is recommended: 

```python
feat(auth): implement registration
feat(flights): add round-trip search
fix(hotels): prevent double booking
refactor(payments): simplify refund logic
docs(api): document booking endpoints 
```

Avoid vague messages such as: 

```ignorefile
update
changes
final
fix 
```

## 10.7 Merge Conflicts and Collaboration

Students must regularly synchronize their branches with develop. 

Merge conflicts must be resolved carefully. The team leader is responsible for verifying that conflict resolution does not remove another team member’s work. 

Git history must demonstrate meaningful contributions throughout the project. 

## 11 AI Usage Policy

Generative AI tools are allowed in this project. 

Examples include ChatGPT, GitHub Copilot, Claude, Gemini, and similar development assistants. 

AI tools may be used for: 

• explaining concepts; 

• brainstorming implementation approaches; 

• generating or reviewing code; 

• debugging and refactoring; 

• improving documentation. 

However, AI usage must be transparent and documented. 

## 11.1 Mandatory AI Prompt Log

Each repository must contain: 

```batch
AI_PROMPTS.txt 
```

Students must record prompts that materially contributed to the submitted project. 

A recommended entry format is: 

```txt
Date: 2026-10-10
Student: Student Name
Tool: ChatGPT
Related Requirement: FLT-22

Prompt:
How can concurrent flight bookings be handled?

How the output was used:
Used the explanation to design the inventory-hold implementation. 
```

For multi-turn conversations, students may include the important prompts/responses or provide a chronological record explaining how AI contributed. 

## 11.2 AI Usage Regulations

a) Students are responsible for all submitted code, including AI-generated code. 

b) Students must understand and explain their implementation during project discussions. 

c) AI-generated output must be reviewed before integration. 

d) Sensitive information, passwords, tokens, and credentials must not be shared with AI tools. 

e) The prompt log must be maintained throughout development. 

f) Failure to disclose substantial AI-assisted work may violate submission regulations. 

The purpose of this policy is to encourage responsible AI-assisted development while maintaining transparency, accountability, and understanding. 

## 12 Optional Bonus Requirements

After completing mandatory requirements, teams may implement the optional bonus features listed in the oficial requirements workbook. 

These may include: 

• email verification and email-based password recovery; 

• email notifications; 

• flight booking changes and seat selection; 

• hotel moderator replies to reviews; 

• attaching confirmed bookings to itineraries; 

• itinerary PDF export; 

• attaching itineraries to blog posts; 

• administrator analytics and favourites, where specified in the workbook. 

The oficial workbook defines the exact scope and acceptance criteria for optional features. 

Bonus features must not replace mandatory requirements. 

Cloud deployment is not mandatory. The application may be developed and demonstrated locally using MongoDB Atlas and the required external services. 

## 13 Milestone Deliverables

## 13.1 Milestone 1: Backend

The backend milestone submission must contain: 

• fully implemented NestJS backend; 

• MongoDB Atlas integration; 

• documented REST API using Swagger; 

• README with setup instructions; 

• updated AI\_PROMPTS.txt; 

• Git history showing team contributions. 

The backend will be evaluated through Swagger UI. 

## 13.2 Milestone 2: Frontend and Final Integration

The final milestone submission must contain: 

• complete Next.js frontend; 

• integrated backend and frontend; 

• working mandatory workflows for all roles; 

• final README and setup instructions; 

• updated AI\_PROMPTS.txt; 

• complete GitHub contribution history. 

## 14 Important Notes

• The oficial Excel requirements sheet remains the authoritative source for individual functional requirements. 

• Students may introduce additional database entities, API endpoints, services, and components when technically justified. 

• Security, validation, and authorization must be implemented on the backend, even when frontend validation exists. 

• Students must understand and justify major architectural and implementation decisions during project discussions. 

• GitHub history and the AI prompt log form part of the submitted project material. 
