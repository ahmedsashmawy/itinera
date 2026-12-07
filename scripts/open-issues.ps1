#Requires -Version 7.0
<#
.SYNOPSIS
Opens the Milestone 1 requirement issues from the plan files and docs/api/endpoints.csv.

.DESCRIPTION
One issue per requirement ID. Each issue carries the requirement text, its lane, module,
complexity, points and dependencies, and every route in docs/api/endpoints.csv that cites
the ID as a checklist. The 18 IDs with no route carry an end-to-end checklist instead.

The script validates the plan before it writes anything:
- 115 IDs, 104 mandatory + 11 bonus, no duplicates.
- Per-lane mandatory/bonus counts and points, 190 points in total.
- 145 CSV rows; every cited ID belongs to a lane the route owner covers.
- Exactly the 18 known no-route IDs are absent from the CSV.

The label set is one label per lane, one per module and one per kind. The milestone is M1.
A dry run makes no network calls and creates nothing.

.PARAMETER DryRun
Validate, print the plan and one sample issue body, and stop. No gh call is made.

.PARAMETER Bonus
Open the 11 bonus issues instead of the 104 mandatory ones. Run it only after the
mandatory issues exist and the owners have unlocked the bonus work.

.PARAMETER Repo
owner/name of the target repository.

.PARAMETER Milestone
Milestone title to attach. Defaults to M1.

.PARAMETER SampleId
Print this requirement's issue body in the dry run. Defaults to the first issue.

.EXAMPLE
pwsh ./scripts/open-issues.ps1 -DryRun

.EXAMPLE
pwsh ./scripts/open-issues.ps1

.EXAMPLE
pwsh ./scripts/open-issues.ps1 -Bonus
#>
[CmdletBinding()]
param(
    [switch]$DryRun,
    [switch]$Bonus,
    [string]$Repo = 'ahmedsashmawy/travel-booking-platform',
    [string]$Milestone = 'M1',
    [string]$SampleId = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $Root 'docs/PLAN.md'))) {
    throw "Run this script from the repository: docs/PLAN.md not found under $Root."
}
Set-Location -LiteralPath $Root

# ---------------------------------------------------------------------------
# Expected shape. A difference is a plan bug or a broken parser, not a warning.
# ---------------------------------------------------------------------------

$ExpectedCsvRows       = 145
$ExpectedIdCount       = 115
$ExpectedMandatory     = 104
$ExpectedBonus         = 11
$ExpectedTotalPoints   = 190
$ExpectedLanePoints    = [ordered]@{ P1 = 30; P2 = 21; P3 = 21; P4 = 22; P5 = 25; P6 = 23; P7 = 21; P8 = 27 }
$ExpectedLaneMandatory = [ordered]@{ P1 = 17; P2 = 12; P3 = 12; P4 = 9; P5 = 13; P6 = 11; P7 = 15; P8 = 15 }
$ExpectedLaneBonus     = [ordered]@{ P1 = 2; P2 = 2; P3 = 1; P4 = 1; P5 = 2; P6 = 1; P7 = 1; P8 = 1 }
$ExpectedNoRoute       = @(
    'ACC-10', 'ACC-18', 'FLT-30', 'GEN-01-B', 'GEN-02', 'GEN-03', 'GEN-04',
    'GEN-05', 'GEN-06', 'GEN-11', 'GEN-13', 'GEN-14', 'GEN-15', 'GEN-16',
    'GEN-17', 'HTL-17', 'ITN-09', 'PAY-04'
)
$MilestoneDue = '2026-11-20T23:59:59Z'

# Short issue titles. The requirement text stays verbatim in the body.
$TitleById = @{
    'ACC-01'   = 'Guest registration with consent'
    'ACC-04'   = 'Login with email and password'
    'ACC-05'   = 'Login lockout after five failures'
    'ACC-06'   = 'Logout and idle session expiry'
    'ACC-07a'  = 'Admin password reset to temporary password'
    'ACC-08'   = 'Change password'
    'ACC-09'   = 'Edit profile fields'
    'ACC-10'   = 'Redirect guests to login and back'
    'ACC-11'   = 'Booking and itinerary ownership checks'
    'ACC-12'   = 'Account deactivation'
    'ACC-18'   = 'Seed the admin account'
    'ACC-19'   = 'HttpOnly cookie sessions and GET /auth/me'
    'GEN-02'   = 'Field-level validation messages'
    'GEN-05'   = 'Pagination at 10 rows'
    'GEN-11'   = 'Booking lifecycle transitions'
    'GEN-12'   = 'Seed reference data'
    'GEN-13'   = 'Backend-enforced validation and hashed passwords'
    'ACC-02'   = 'Email verification link'
    'ACC-07'   = 'Forgot-password reset link'

    'ACC-13'   = 'Create a moderator bound to one provider'
    'ACC-14'   = 'Admin accounts list'
    'ACC-15'   = 'Suspend moderators and deactivate providers'
    'ACC-16'   = 'Suspend and reactivate users'
    'ACC-17'   = 'Admin bookings list'
    'GEN-01'   = 'In-app notifications'
    'GEN-03'   = 'Confirm destructive actions'
    'GEN-04'   = 'Friendly empty states'
    'GEN-07'   = 'Audit log for admin actions'
    'GEN-08'   = 'Image upload limits and storage'
    'GEN-09'   = 'Report content once'
    'GEN-10'   = 'Moderate reports and content'
    'GEN-01-B' = 'Email delivery of notifications'
    'BON-01'   = 'Admin analytics dashboard'

    'FLT-01'   = 'Airline profiles and logos'
    'FLT-02'   = 'Read-only airport reference'
    'FLT-03'   = 'Create a flight in UTC'
    'FLT-04'   = 'Cabin categories and seat inventory'
    'FLT-05'   = 'Edit a scheduled flight'
    'FLT-06'   = 'Cancel a flight and refund 100%'
    'FLT-08'   = 'Extra baggage pricing and limits'
    'FLT-09'   = 'Cancellation tiers'
    'FLT-17'   = 'Flight details page'
    'FLT-29'   = 'Airline moderator flight bookings and CSV export'
    'FLT-30'   = 'Flight status and searchability'
    'GEN-06'   = 'Local time zones on flight times'
    'FLT-28'   = 'Seat selection'

    'FLT-11'   = 'Flight search'
    'FLT-12'   = 'Round trip, passenger types and cabin filter'
    'FLT-15'   = 'Price filter and sorting'
    'FLT-19'   = 'Passenger details and extra baggage'
    'FLT-21'   = 'Booking summary before payment'
    'FLT-22'   = 'Atomic seat hold for 10 minutes'
    'FLT-23'   = 'Confirm, reference and e-ticket PDF'
    'FLT-25'   = 'User flight bookings list'
    'FLT-26'   = 'Cancel a flight booking'
    'FLT-27'   = 'Change flight or date'

    'HTL-01'   = 'Hotel profiles'
    'HTL-02'   = 'Hotel details page'
    'HTL-03'   = 'Add a room'
    'HTL-04'   = 'Room availability ranges'
    'HTL-05'   = 'Edit a room'
    'HTL-06'   = 'Block, deactivate or delete a room'
    'HTL-08'   = 'Room status by date range'
    'HTL-09'   = 'Check-in and check-out times'
    'HTL-10'   = 'Cancellation tiers'
    'GEN-14'   = 'Information architecture'
    'GEN-15'   = 'Intuitive interface and workflows'
    'GEN-16'   = 'Feedback and responsive layout'
    'GEN-17'   = 'Visual consistency'
    'BON-02'   = 'Favourites list'
    'ITN-28'   = 'Itinerary PDF export'

    'HTL-11'   = 'Hotel search'
    'HTL-12'   = 'Hotel filters and sorting'
    'HTL-15'   = 'Hotel room list for dates'
    'HTL-16'   = 'Multi-room reservation'
    'HTL-17'   = 'Confirm reservation and reference'
    'HTL-18'   = 'Atomic room hold for 10 minutes'
    'HTL-20'   = 'User reservations list'
    'HTL-21'   = 'Cancel a reservation'
    'HTL-22'   = 'Hotel moderator reservations'
    'HTL-23'   = 'Complete, rate and review a stay'
    'HTL-24'   = 'Hotel rating and reviews list'
    'HTL-26'   = 'Moderator reply to a review'

    'PAY-01'   = 'Stripe PaymentIntent and webhook confirmation'
    'PAY-02'   = 'Policy acceptance before payment'
    'PAY-03'   = 'Refunds on cancellation'
    'PAY-04'   = 'Single platform currency'
    'BLG-01'   = 'Create and publish a post'
    'BLG-02'   = 'Browse and read posts'
    'BLG-03'   = 'List own posts including drafts'
    'BLG-04'   = 'Edit and delete own posts'
    'BLG-05'   = 'Comment on a post'
    'BLG-06'   = 'Like and unlike a post'
    'BLG-07'   = 'Edit and delete own comments'
    'BLG-08'   = 'Post tags'
    'BLG-09'   = 'Search posts by keyword'
    'BLG-10'   = 'Post images'
    'BLG-12'   = 'Public author page'
    'BLG-13'   = 'Attach an itinerary to a post'

    'ITN-01'   = 'Itinerary CRUD'
    'ITN-03'   = 'List own itineraries'
    'ITN-05'   = 'Add and edit days'
    'ITN-07'   = 'Delete a day'
    'ITN-08'   = 'Reorder days'
    'ITN-09'   = 'Group consecutive days by city'
    'ITN-10'   = 'Activity CRUD'
    'ITN-12'   = 'Activity images'
    'ITN-14'   = 'Daily budgets and totals'
    'ITN-16'   = 'Transport cost entries'
    'ITN-18'   = 'FX conversion and rate cache'
    'ITN-20'   = 'Public or private visibility'
    'ITN-21'   = 'Public itinerary search and clone'
    'ITN-25'   = 'Hotels for a city group'
    'ITN-26'   = 'Flights for an itinerary'
    'ITN-27'   = 'Link bookings to itinerary days'
}

# The 18 IDs without a route. Each carries the checks its e2e run must prove.
$NoRouteChecks = @{
    'ACC-10' = @(
        'Guest opens a restricted action (book, review or post) and is sent to login.',
        'After login the guest returns to the same action with its context intact.'
    )
    'ACC-18' = @(
        'The seed creates the admin account; no admin self-registration route exists.',
        'The seeded admin logs in and reaches the admin area.'
    )
    'FLT-30' = @(
        'A Scheduled flight becomes Departed once its departure time has passed.',
        'Only Scheduled flights appear in search and accept edits or bookings.'
    )
    'GEN-01-B' = @(
        'Each GEN-01 notification also queues an email through SMTP or the file outbox.',
        'A moderator invitation email reaches the test inbox and delivery status is recorded.'
    )
    'GEN-02' = @(
        'Every form rejects invalid or missing fields with a message next to the field.',
        'No request reaches the API until the field-level checks pass.'
    )
    'GEN-03' = @(
        'Delete and cancel actions ask for confirmation before the request is sent.',
        'Dismissing the confirmation changes nothing on the server.'
    )
    'GEN-04' = @(
        'An empty list or search shows a friendly empty state, not a blank page or an error.'
    )
    'GEN-05' = @(
        'A list with more than 10 rows shows 10 per page and page 2 continues without duplicates.',
        'The same page size applies to the reference lists.'
    )
    'GEN-06' = @(
        'Flight departure and arrival times display in each airport IANA local time.',
        'The response carries the zone alongside the time; UTC is never shown raw.'
    )
    'GEN-11' = @(
        'Only Pending Payment -> Confirmed/Expired and Confirmed -> Completed/Cancelled are accepted.',
        'Any other transition returns 409 with the current status and changes nothing.'
    )
    'GEN-13' = @(
        'A request that skips frontend validation is still rejected by the backend.',
        'Passwords are stored only as salted hashes; no plaintext appears in the database or logs.'
    )
    'GEN-14' = @(
        'Main sections are reachable from the menus; a previous page can be reached without losing unrelated data.',
        'Cancelling an action leaves the rest of the form or page intact.'
    )
    'GEN-15' = @(
        'A first-time user can complete the main task for each role with visible labels and no dead ends.',
        'Action labels describe the result and no workflow asks for the same data twice.'
    )
    'GEN-16' = @(
        'Loading, success and error states are visible for every action.',
        'The layout holds at desktop, tablet and mobile widths; an invalid input shows a recovery message.'
    )
    'GEN-17' = @(
        'Colour, typography, spacing and components match across pages.',
        'Menus, buttons, forms and tables are aligned with no unstyled or inconsistent control.'
    )
    'HTL-17' = @(
        'A successful hotel payment confirms every room in the reservation under one reference.',
        'The confirmation page and the in-app notification show the reservation details.'
    )
    'ITN-09' = @(
        'Saving a day without a city is rejected.',
        'Consecutive days in the same city render as one group with its day count and budget subtotal.'
    )
    'PAY-04' = @(
        'Every booking, payment and refund amount uses the single platform currency.',
        'Itinerary conversion never changes a booking price.'
    )
}

if ($TitleById.Count -ne $ExpectedIdCount) {
    throw "Title map has $($TitleById.Count) entries; expected $ExpectedIdCount."
}
if ($NoRouteChecks.Count -ne $ExpectedNoRoute.Count) {
    throw "No-route checklist map has $($NoRouteChecks.Count) entries; expected $($ExpectedNoRoute.Count)."
}

# ---------------------------------------------------------------------------
# Plan parsing
# ---------------------------------------------------------------------------

function Get-PlanLanes {
    $lanes = @()
    for ($n = 1; $n -le 8; $n++) {
        $laneId = "P$n"
        $file = Join-Path $Root "docs/plan/$laneId.md"
        if (-not (Test-Path -LiteralPath $file)) {
            throw "Missing lane file: $file"
        }
        $text = (Get-Content -LiteralPath $file -Raw) -replace "`r`n", "`n"

        $header = [regex]::Match($text, '(?m)^> Lane \*\*(P\d)\*\* of 8\s+(\S+)\s+(.+?)\s*$')
        if (-not $header.Success) {
            throw "$file has no matching lane header."
        }
        if ($header.Groups[1].Value -ne $laneId) {
            throw "$file declares lane $($header.Groups[1].Value); expected $laneId."
        }
        $member = ($header.Groups[3].Value -split [regex]::Escape($header.Groups[2].Value))[0].Trim()

        $tableMatches = [regex]::Matches(
            $text,
            '(?m)^\| ([A-Z]{3}-\d{2}[a-z]?(?:-B)?) \| ([^|]+?) \| (Low|Medium|High) \| (\d+) \| ([^|]*?) \| (mandatory|bonus) \|$'
        )
        if ($tableMatches.Count -eq 0) {
            throw "$file has no requirement rows in section 1."
        }

        $section10 = $text.IndexOf('## 10. Requirement text')
        if ($section10 -lt 0) {
            throw "$file has no section 10."
        }
        $textMatches = [regex]::Matches(
            $text.Substring($section10),
            '(?ms)^\*\*([A-Z]{3}-\d{2}[a-z]?(?:-B)?)\*\* \(([^)]*)\)\s*\r?\n\s*\r?\n> (.+?)(?=\r?\n\s*\r?\n\*\*|\z)'
        )
        $textById = @{}
        foreach ($m in $textMatches) {
            $id = $m.Groups[1].Value
            if ($textById.ContainsKey($id)) {
                throw "$file quotes $id twice in section 10."
            }
            $textById[$id] = ($m.Groups[3].Value -replace '\s+', ' ').Trim()
        }

        $requirements = @()
        foreach ($m in $tableMatches) {
            $id = $m.Groups[1].Value.Trim()
            if (-not $textById.ContainsKey($id)) {
                throw "$file lists $id in section 1 but does not quote it in section 10."
            }
            $requirements += [pscustomobject]@{
                Lane       = $laneId
                Member     = $member
                ID         = $id
                Module     = $m.Groups[2].Value.Trim()
                Complexity = $m.Groups[3].Value
                Points     = [int]$m.Groups[4].Value
                DependsOn  = $m.Groups[5].Value.Trim()
                Kind       = $m.Groups[6].Value
                Text       = $textById[$id]
            }
            $textById.Remove($id)
        }
        if ($textById.Count -gt 0) {
            throw "$file quotes IDs in section 10 that section 1 does not list: $($textById.Keys -join ', ')."
        }

        $lanes += [pscustomobject]@{
            Id           = $laneId
            Member       = $member
            File         = "docs/plan/$laneId.md"
            Requirements = $requirements
        }
    }
    return $lanes
}

$lanes = @(Get-PlanLanes)
if ($lanes.Count -ne 8) {
    throw "Parsed $($lanes.Count) lanes; expected 8."
}

$allRequirements = @()
foreach ($lane in $lanes) {
    $allRequirements += $lane.Requirements
}
$laneOf = @{}
foreach ($req in $allRequirements) {
    $laneOf[$req.ID] = $req.Lane
}

$idCount = @($allRequirements).Count
$uniqueIdCount = @($allRequirements | Select-Object -ExpandProperty ID | Sort-Object -Unique).Count
if ($idCount -ne $ExpectedIdCount -or $uniqueIdCount -ne $ExpectedIdCount) {
    throw "Parsed $idCount rows with $uniqueIdCount unique IDs; expected $ExpectedIdCount unique."
}

$mandatory = @($allRequirements | Where-Object Kind -eq 'mandatory')
$bonusRequirements = @($allRequirements | Where-Object Kind -eq 'bonus')
$totalPoints = ($allRequirements | Measure-Object -Property Points -Sum).Sum
if ($mandatory.Count -ne $ExpectedMandatory) {
    throw "Parsed $($mandatory.Count) mandatory IDs; expected $ExpectedMandatory."
}
if ($bonusRequirements.Count -ne $ExpectedBonus) {
    throw "Parsed $($bonusRequirements.Count) bonus IDs; expected $ExpectedBonus."
}
if ($totalPoints -ne $ExpectedTotalPoints) {
    throw "Parsed $totalPoints points; expected $ExpectedTotalPoints."
}

foreach ($lane in $lanes) {
    $laneMandatory = @($lane.Requirements | Where-Object Kind -eq 'mandatory')
    $laneBonus = @($lane.Requirements | Where-Object Kind -eq 'bonus')
    $lanePoints = ($lane.Requirements | Measure-Object -Property Points -Sum).Sum
    if ($laneMandatory.Count -ne $ExpectedLaneMandatory[$lane.Id]) {
        throw "$($lane.Id) has $($laneMandatory.Count) mandatory IDs; expected $($ExpectedLaneMandatory[$lane.Id])."
    }
    if ($laneBonus.Count -ne $ExpectedLaneBonus[$lane.Id]) {
        throw "$($lane.Id) has $($laneBonus.Count) bonus IDs; expected $($ExpectedLaneBonus[$lane.Id])."
    }
    if ($lanePoints -ne $ExpectedLanePoints[$lane.Id]) {
        throw "$($lane.Id) has $lanePoints points; expected $($ExpectedLanePoints[$lane.Id])."
    }
}

foreach ($req in $allRequirements) {
    if (-not $TitleById.ContainsKey($req.ID)) {
        throw "No issue title for $($req.ID)."
    }
}
foreach ($id in $TitleById.Keys) {
    if (-not $laneOf.ContainsKey($id)) {
        throw "Title map has $id, but no lane owns it."
    }
}

# CSV ---------------------------------------------------------------

$csvPath = Join-Path $Root 'docs/api/endpoints.csv'
$endpoints = @(Import-Csv -LiteralPath $csvPath)
if ($endpoints.Count -ne $ExpectedCsvRows) {
    throw "docs/api/endpoints.csv has $($endpoints.Count) data rows; expected $ExpectedCsvRows."
}

$routesById = @{}
foreach ($route in $endpoints) {
    foreach ($raw in ($route.requirements -split ',')) {
        $id = $raw.Trim()
        if (-not $id) { continue }
        if (-not $laneOf.ContainsKey($id)) {
            throw "$($route.method) $($route.path) cites $id, which no lane owns."
        }
        if (-not $routesById.ContainsKey($id)) {
            $routesById[$id] = @()
        }
        $routesById[$id] += $route
    }
}
foreach ($id in @($routesById.Keys)) {
    $routesById[$id] = @($routesById[$id] | Sort-Object -Property method, path -Unique)
}

foreach ($route in $endpoints) {
    $owners = @($route.owner -split '\+' | ForEach-Object { $_.Trim() })
    if (-not $laneOf.ContainsKey($route.primary_requirement)) {
        throw "$($route.method) $($route.path) has primary $($route.primary_requirement), which no lane owns."
    }
    foreach ($raw in ($route.requirements -split ',')) {
        $id = $raw.Trim()
        if (-not $id) { continue }
        if ($laneOf[$id] -notin $owners) {
            throw "$($route.method) $($route.path) is owned by $($route.owner) but cites $id from $($laneOf[$id])."
        }
    }
}

$planIds = @($allRequirements | Select-Object -ExpandProperty ID | Sort-Object)
$csvIds = @($routesById.Keys | Sort-Object)
$missingFromCsv = @($planIds | Where-Object { $_ -notin $csvIds } | Sort-Object)
$expectedNoRoute = @($ExpectedNoRoute | Sort-Object)
if (($missingFromCsv -join ',') -ne ($expectedNoRoute -join ',')) {
    throw "No-route set changed. Found: $($missingFromCsv -join ', '); expected: $($expectedNoRoute -join ', ')."
}
foreach ($id in $ExpectedNoRoute) {
    if (-not $NoRouteChecks.ContainsKey($id)) {
        throw "No-route ID $id has no e2e checklist."
    }
}
foreach ($id in $NoRouteChecks.Keys) {
    if ($id -notin $ExpectedNoRoute) {
        throw "Checklist map has $id, but it is not a no-route ID."
    }
}

# ---------------------------------------------------------------------------
# Issue body
# ---------------------------------------------------------------------------

function New-IssueBody {
    param(
        [pscustomobject]$Requirement,
        [object[]]$Routes
    )

    $depends = if ([string]::IsNullOrWhiteSpace($Requirement.DependsOn)) { 'None' } else { $Requirement.DependsOn }
    $lines = [System.Collections.Generic.List[string]]::new()
    $routeList = @($Routes | Where-Object { $null -ne $_ })
    $lines.Add('## Requirement')
    $lines.Add('')
    $lines.Add("> $($Requirement.Text)")
    $lines.Add('')
    $lines.Add('| Field | Value |')
    $lines.Add('|---|---|')
    $lines.Add("| Lane | $($Requirement.Lane) - $($Requirement.Member) |")
    $lines.Add("| Module | $($Requirement.Module) |")
    $lines.Add("| Complexity | $($Requirement.Complexity) |")
    $lines.Add("| Points | $($Requirement.Points) |")
    $lines.Add("| Depends on | $depends |")
    $lines.Add("| Kind | $($Requirement.Kind) |")
    $lines.Add('')
    $lines.Add('## Endpoints')
    $lines.Add('')

    if ($routeList.Count -gt 0) {
        foreach ($route in $routeList) {
            $primary = if ($route.primary_requirement -eq $Requirement.ID) { ', primary' } else { '' }
            $lines.Add("- [ ] ``$($route.method) $($route.path)`` ($($route.'class')$primary)")
        }
    }
    else {
        $lines.Add('No HTTP route. This requirement is verified end to end:')
        $lines.Add('')
        foreach ($check in $NoRouteChecks[$Requirement.ID]) {
            $lines.Add("- [ ] $check")
        }
    }

    $lines.Add('')
    $lines.Add('## Done when')
    $lines.Add('')
    if ($routeList.Count -gt 0) {
        $lines.Add('- [ ] DTO validation and the guards or ownership checks this route requires are in place.')
        $lines.Add('- [ ] Swagger documents each route with an example.')
    }
    else {
        $lines.Add('- [ ] The e2e checks above are automated or recorded in the lane test list.')
    }
    $lines.Add('- [ ] The requirement ID appears in the branch, commits and PR.')
    $lines.Add('- [ ] The e2e checks for this requirement pass.')
    $lines.Add('- [ ] AI_PROMPTS.txt has an entry if AI helped with the change.')
    $lines.Add('')
    $lines.Add("Reference: ``docs/plan/$($Requirement.Lane).md``, ``docs/api/endpoints.csv``, ``PLAN.md`` section 7.")
    return ($lines -join "`n")
}

# Label set: lane, module, kind.
$LabelDefs = @()
$laneColors = @{
    P1 = '1f77b4'; P2 = '2ca02c'; P3 = '9467bd'; P4 = 'd62728'
    P5 = 'ff7f0e'; P6 = '8c564b'; P7 = '17becf'; P8 = 'bcbd22'
}
foreach ($lane in $lanes) {
    $LabelDefs += [pscustomobject]@{
        Name        = $lane.Id
        Color       = $laneColors[$lane.Id]
        Description = "Lane $($lane.Id) - $($lane.Member)"
    }
}
$moduleNames = @($allRequirements | Select-Object -ExpandProperty Module | Sort-Object -Unique)
foreach ($module in $moduleNames) {
    $slug = ($module.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
    $LabelDefs += [pscustomobject]@{
        Name        = "module:$slug"
        Color       = '6e7781'
        Description = "Module - $module"
    }
}
$LabelDefs += [pscustomobject]@{ Name = 'mandatory'; Color = 'd73a4a'; Description = 'Mandatory for Milestone 1' }
$LabelDefs += [pscustomobject]@{ Name = 'bonus'; Color = '0e8a16'; Description = 'Bonus, opened on unlock' }

# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

try {
    $kind = if ($Bonus) { 'bonus' } else { 'mandatory' }
    $selected = @($allRequirements | Where-Object Kind -eq $kind | Sort-Object -Property Lane, ID)
    if ($selected.Count -eq 0) {
        throw "No $kind requirements found."
    }

    $titleOf = {
        param($req)
        "[$($req.Lane)] $($req.ID) - $($TitleById[$req.ID])"
    }
    $labelsOf = {
        param($req)
        $slug = ($req.Module.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
        @($req.Lane, "module:$slug", $req.Kind)
    }

    Write-Output "Repository: $Repo"
    Write-Output "Milestone:  $Milestone (due 2026-11-20)"
    Write-Output "Mode:       $(if ($DryRun) { 'DRY RUN - no network calls, nothing created' } else { 'execute' })"
    Write-Output "Issue set:  $kind"
    Write-Output "Issues:     $($selected.Count)"
    Write-Output "By lane:    $((($selected | Group-Object Lane | Sort-Object Name | ForEach-Object { "$($_.Name) $($_.Count)" }) -join ', '))"
    Write-Output "By module:  $((($selected | Group-Object Module | Sort-Object Name | ForEach-Object { "$($_.Name) $($_.Count)" }) -join ', '))"
    Write-Output "Labels:     $($LabelDefs.Count) total ($($LabelDefs.Name -join ', '))"
    Write-Output "Title format: [P1] ACC-01 - Guest registration with consent"
    Write-Output ''

    if ($DryRun) {
        $sampleIssue = if ($SampleId) {
            $found = @($selected | Where-Object ID -eq $SampleId)
            if ($found.Count -ne 1) {
                throw "Sample ID $SampleId is not in the $kind set."
            }
            $found[0]
        }
        else {
            $selected[0]
        }
        $sampleRoutes = @()
        if ($routesById.ContainsKey($sampleIssue.ID)) {
            $sampleRoutes = @($routesById[$sampleIssue.ID])
        }
        Write-Output '--- Sample issue ---'
        Write-Output "Title:  $(& $titleOf $sampleIssue)"
        Write-Output "Labels: $((& $labelsOf $sampleIssue) -join ', ')"
        Write-Output ''
        Write-Output (New-IssueBody -Requirement $sampleIssue -Routes $sampleRoutes)
        Write-Output '--- End sample ---'
        Write-Output ''
        Write-Output 'Dry run complete. No gh call was made.'
        exit 0
    }

    $gh = Get-Command gh -ErrorAction SilentlyContinue
    if (-not $gh) {
        throw 'GitHub CLI (gh) is not installed or not on PATH.'
    }
    $null = & gh auth status 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw 'gh is not authenticated. Run gh auth login first.'
    }
    $null = & gh repo view $Repo --json name 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Cannot read repository $Repo with the current gh token."
    }

    $milestoneTitles = @(& gh api "repos/$Repo/milestones?state=all&per_page=100" --jq '.[].title' 2>&1)
    if ($LASTEXITCODE -ne 0) {
        throw "Could not list milestones for $Repo."
    }
    if ($milestoneTitles -notcontains $Milestone) {
        $null = & gh api -X POST "repos/$Repo/milestones" `
            -f "title=$Milestone" `
            -f 'state=open' `
            -f "due_on=$MilestoneDue" `
            -f 'description=Milestone 1 - backend, due 20/11/2026' 2>&1
        if ($LASTEXITCODE -ne 0) {
            throw "Could not create milestone $Milestone."
        }
        Write-Output "Created milestone $Milestone."
    }

    $existingLabels = @(& gh api "repos/$Repo/labels?per_page=100" --paginate --jq '.[].name' 2>&1)
    if ($LASTEXITCODE -ne 0) {
        throw "Could not list labels for $Repo."
    }
    $createdLabels = 0
    foreach ($label in $LabelDefs) {
        if ($existingLabels -contains $label.Name) { continue }
        $null = & gh label create $label.Name --repo $Repo --color $label.Color --description $label.Description 2>&1
        if ($LASTEXITCODE -ne 0) {
            throw "Could not create label $($label.Name)."
        }
        $createdLabels++
    }
    Write-Output "Labels: $createdLabels created, $($LabelDefs.Count - $createdLabels) already present."

    $existingJson = & gh issue list --repo $Repo --state all --limit 1000 --json number,title 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Could not list existing issues for $Repo."
    }
    $existingById = @{}
    foreach ($issue in @($existingJson | ConvertFrom-Json)) {
        if ($issue.title -match '^\[P\d\]\s+([A-Z]{3}-\d{2}[a-z]?(?:-B)?)\s+-') {
            $existingById[$Matches[1]] = $issue.number
        }
    }

    $created = 0
    $skipped = 0
    $failed = @()
    foreach ($req in $selected) {
        $title = & $titleOf $req
        $labels = @(& $labelsOf $req)
        $id = $req.ID
        if ($existingById.ContainsKey($id)) {
            Write-Output "SKIP   $title (already #$($existingById[$id]))"
            $skipped++
            continue
        }

        $routes = @()
        if ($routesById.ContainsKey($id)) {
            $routes = @($routesById[$id])
        }
        $body = New-IssueBody -Requirement $req -Routes $routes
        $output = $body | & gh issue create `
            --repo $Repo `
            --title $title `
            --body-file - `
            --label ($labels -join ',') `
            --milestone $Milestone 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-Output "FAIL   $title"
            Write-Output ($output | Out-String)
            $failed += $id
            continue
        }
        Write-Output "CREATE $title -> $($output | Select-Object -Last 1)"
        $created++
        Start-Sleep -Milliseconds 250
    }

    Write-Output ''
    Write-Output "Created: $created"
    Write-Output "Skipped: $skipped"
    Write-Output "Failed:  $($failed.Count)"
    if ($failed.Count -gt 0) {
        Write-Output "Failed IDs: $($failed -join ', ')"
        exit 1
    }
    exit 0
}
catch {
    Write-Error $_.Exception.Message
    exit 1
}
