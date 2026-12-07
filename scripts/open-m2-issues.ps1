#Requires -Version 5.1
<#
.SYNOPSIS
Opens the Milestone 2 requirement issues from docs/plan-m2/* and docs/frontend/routes.csv.

.DESCRIPTION
One issue per requirement ID (104 mandatory + 11 bonus = 115 total, matching the exact
190-point M1 partition). Each issue carries the verbatim requirement text from
docs/plan-m2/P1..P8.md section 10, its lane/module/complexity/points/dependencies metadata,
the Milestone 2 Next.js routes from docs/frontend/routes.csv (with rendering strategy, auth
mode, and consumed endpoints), and a Milestone 2 Done-When checklist.

Validated before creating anything:
- 115 IDs (104 mandatory + 11 bonus), zero duplicates.
- Per-lane mandatory/bonus counts and points summing to 190.
- All 115 verbatim requirement quotes present in docs/plan-m2/P1..P8.md section 10.
- All routes in docs/frontend/routes.csv have valid rendering strategies (ISR, SSR,
  SSR+Client, Client), valid owners matching every cited requirement ID, and 100%
  requirement coverage (0 orphan IDs).

.PARAMETER DryRun
Validate everything, print the summary and one sample issue body, and exit without calling gh.

.PARAMETER Bonus
Open the 11 bonus issues instead of the 104 mandatory ones.

.PARAMETER Repo
Target owner/name GitHub repository.

.PARAMETER Milestone
GitHub milestone title. Defaults to M2.

.PARAMETER SampleId
Specific requirement ID to preview in -DryRun mode.
#>
[CmdletBinding()]
param(
    [switch]$DryRun,
    [switch]$Bonus,
    [string]$Repo = 'ahmedsashmawy/travel-booking-platform',
    [string]$Milestone = 'M2',
    [string]$SampleId = ''
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$OutputEncoding = $utf8NoBom
[Console]::OutputEncoding = $utf8NoBom

$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path -LiteralPath (Join-Path $Root 'docs/PLAN_M2.md'))) {
    throw "Run this script from the repository: docs/PLAN_M2.md not found under $Root."
}
Set-Location -LiteralPath $Root

$ExpectedIdCount       = 115
$ExpectedMandatory     = 104
$ExpectedBonus         = 11
$ExpectedTotalPoints   = 190
$ExpectedLanePoints    = [ordered]@{ P1 = 30; P2 = 21; P3 = 21; P4 = 22; P5 = 25; P6 = 23; P7 = 21; P8 = 27 }
$ExpectedLaneMandatory = [ordered]@{ P1 = 17; P2 = 12; P3 = 12; P4 = 9; P5 = 13; P6 = 11; P7 = 15; P8 = 15 }
$ExpectedLaneBonus     = [ordered]@{ P1 = 2; P2 = 2; P3 = 1; P4 = 1; P5 = 2; P6 = 1; P7 = 1; P8 = 1 }
$AllowedRenderings     = @('ISR', 'SSR', 'SSR+Client', 'Client')
$MilestoneDue          = '2026-12-11T23:59:59Z'

$TitleById = @{
    'ACC-01'   = 'Registration page with validation and consent'
    'ACC-04'   = 'Login UI and role home redirect'
    'ACC-05'   = 'Lockout banner after five failed logins'
    'ACC-06'   = 'Logout and expired-session redirect UX'
    'ACC-07a'  = 'Admin temporary password reset action'
    'ACC-08'   = 'Change-password page and forced-reset gate'
    'ACC-09'   = 'Profile editor and preferred currency'
    'ACC-10'   = 'Guest redirect to login?next= and return'
    'ACC-11'   = 'Authenticated profile and own-data boundaries'
    'ACC-12'   = 'Account deactivation flow and active-booking guard'
    'ACC-18'   = 'Admin login and no self-signup verification'
    'ACC-19'   = 'HttpOnly cookie session provider and /auth/me'
    'GEN-02'   = 'Shared form Zod and backend field error mapping'
    'GEN-05'   = 'Shared 10-row URL pagination bar'
    'GEN-11'   = 'Booking lifecycle status badge and transition UX'
    'GEN-12'   = 'Shared reference country, city, and currency selectors'
    'GEN-13'   = 'Client UX layered cleanly over backend validation'
    'ACC-02'   = 'Email verification page and resend banner'
    'ACC-07'   = 'Forgot-password and reset-password UI'

    'ACC-13'   = 'Admin moderator creation form with temp password dialog'
    'ACC-14'   = 'Admin accounts table with role and status filters'
    'ACC-15'   = 'Provider deactivation and moderator suspension UX'
    'ACC-16'   = 'Admin user suspension and reactivation controls'
    'ACC-17'   = 'Admin platform bookings explorer'
    'GEN-01'   = 'Header notification bell and inbox page'
    'GEN-03'   = 'Shared ConfirmDialog for destructive actions'
    'GEN-04'   = 'Shared EmptyState across searches and lists'
    'GEN-07'   = 'Admin filterable audit-log viewer'
    'GEN-08'   = 'Shared ImageUploadField wrapper with size and MIME checks'
    'GEN-09'   = 'Shared ReportContentButton modal'
    'GEN-10'   = 'Admin reports moderation queue'
    'GEN-01-B' = 'Notification email status indicator UX'
    'BON-01'   = 'Admin Recharts revenue and booking analytics dashboard'

    'FLT-01'   = 'Airline moderator profile and logo page'
    'FLT-02'   = 'Shared searchable AirportCombobox reference selector'
    'FLT-03'   = 'Airline moderator flight creation with local timestamps'
    'FLT-04'   = 'Cabin capacity and fare editor on scheduled flights'
    'FLT-05'   = 'Scheduled flight edit and capacity-below-booked guard'
    'FLT-06'   = 'Flight cancellation confirmation and 100%-refund notice'
    'FLT-08'   = 'Airline extra-baggage policy form'
    'FLT-09'   = 'Airline cancellation tiers editor'
    'FLT-17'   = 'Public SSR flight details page'
    'FLT-29'   = 'Moderator flight manifest, seats remaining, and CSV export'
    'FLT-30'   = 'Departed flight badge and search/edit lock'
    'GEN-06'   = 'Shared IANA timezone flight clock formatter'
    'FLT-28'   = 'Interactive flight cabin seat selection map'

    'FLT-11'   = 'One-way SSR flight search with URL state'
    'FLT-12'   = 'Round-trip search pairing, passenger types, and 10% infant fare'
    'FLT-15'   = 'Flight price slider and sorting controls'
    'FLT-19'   = 'Passenger details, age rules, and extra baggage wizard'
    'FLT-21'   = 'Pre-payment itemized flight booking summary'
    'FLT-22'   = '10-minute atomic flight hold countdown and recovery'
    'FLT-23'   = 'Confirmed flight reference and e-ticket PDF download'
    'FLT-25'   = 'Traveler bookings list (upcoming, past, cancelled)'
    'FLT-26'   = 'Flight refund preview dialog and confirmed cancellation'
    'FLT-27'   = 'Flight change drawer with fare delta checkout or refund'

    'HTL-01'   = 'Hotel moderator profile and gallery upload page'
    'HTL-02'   = 'Public hotel detail page with lightbox and policies'
    'HTL-03'   = 'Hotel moderator rooms management page'
    'HTL-04'   = 'Non-overlapping room availability window editor'
    'HTL-05'   = 'Room detail and availability range editor'
    'HTL-06'   = 'Room block dates, deactivate, and never-reserved delete guard'
    'HTL-08'   = 'Color-coded room availability matrix by date range'
    'HTL-09'   = 'Hotel check-in and check-out time settings'
    'HTL-10'   = 'Hotel cancellation policy tier settings'
    'GEN-14'   = 'App navigation, hierarchy, and non-destructive routing'
    'GEN-15'   = 'Editorial landing page and role-clear user flows'
    'GEN-16'   = 'Loading skeletons, error boundaries, and 390/768/1280px layout'
    'GEN-17'   = 'Locked DESIGN.md tokens and Tailwind v4 UI consistency'
    'BON-02'   = 'Favourites toggle and /favourites page'
    'ITN-28'   = 'Itinerary PDF download action'

    'HTL-11'   = 'Hotel SSR search by destination, dates, guests, and rooms'
    'HTL-12'   = 'Hotel price filter, rating filter, and sorting UX'
    'HTL-15'   = 'Available hotel rooms selector for stay dates'
    'HTL-16'   = 'Multi-room selection and guest assignment wizard'
    'HTL-17'   = 'Hotel reservation confirmation details'
    'HTL-18'   = 'Hotel 10-minute hold and conflict recovery UX'
    'HTL-20'   = 'Traveler hotel reservations list and detail view'
    'HTL-21'   = 'Hotel cancellation refund preview and confirmation'
    'HTL-22'   = 'Hotel moderator reservations view'
    'HTL-23'   = 'Completed hotel stay rating and review CRUD'
    'HTL-24'   = 'Hotel paginated rating histogram and reviews list'
    'HTL-26'   = 'Hotel moderator reply to customer review'

    'PAY-01'   = 'Stripe PaymentElement checkout, retry, and webhook polling'
    'PAY-02'   = 'Mandatory provider policy display and acceptance gate'
    'PAY-03'   = 'Refund status tracker on cancelled bookings'
    'PAY-04'   = 'Shared formatMoney helper honoring JPY 0 decimals in USD checkout'
    'BLG-01'   = 'Draft and publish blog post composer (plain-text body)'
    'BLG-02'   = 'SSR blog feed and ISR story detail page'
    'BLG-03'   = 'My posts dashboard including drafts and published'
    'BLG-04'   = 'Edit and delete own blog posts with ConfirmDialog'
    'BLG-05'   = 'Blog comments thread Client Island'
    'BLG-06'   = 'Post like toggle Client Island'
    'BLG-07'   = 'Inline edit and delete for own comments'
    'BLG-08'   = 'Bounded post tags input and /tags/[tag] page'
    'BLG-09'   = 'Blog keyword search and interaction-ranked feed'
    'BLG-10'   = 'Post image gallery uploader and zoom viewer'
    'BLG-12'   = 'Public ISR author showcase page'
    'BLG-13'   = 'Attach own itinerary selector and preview card on post'

    'ITN-01'   = 'Create, edit, and delete itinerary flows'
    'ITN-03'   = 'My itineraries list and overview detail page'
    'ITN-05'   = 'Add and edit itinerary days with city selection'
    'ITN-07'   = 'Delete itinerary day with automatic recalculation'
    'ITN-08'   = 'Drag-and-drop and keyboard day reorder with version guard'
    'ITN-09'   = 'Consecutive same-city chapter grouping and subtotals'
    'ITN-10'   = 'Activity CRUD inside itinerary days'
    'ITN-12'   = 'Activity image uploader and gallery grid'
    'ITN-14'   = 'Per-day category budgets and itinerary totals'
    'ITN-16'   = 'Intercity transport cost entries UI'
    'ITN-18'   = 'Live FX budget currency conversion switcher'
    'ITN-20'   = 'Public vs private itinerary visibility toggle'
    'ITN-21'   = 'Public itinerary SSR explore and ISR attributed clone'
    'ITN-25'   = 'Embedded hotel search drawer from city group dates'
    'ITN-26'   = 'Embedded flight search drawer from itinerary route/dates'
    'ITN-27'   = 'Link confirmed flight or hotel bookings to itinerary days'
}

if ($TitleById.Count -ne $ExpectedIdCount) {
    throw "Title map has $($TitleById.Count) entries; expected $ExpectedIdCount."
}

function Read-NormalizedUtf8 {
    param([string]$Path)
    return ((Get-Content -LiteralPath $Path -Raw -Encoding UTF8) -replace "`r`n", "`n")
}

function Get-VerbatimRequirementTexts {
    $texts = @{}
    for ($n = 1; $n -le 8; $n++) {
        $file = Join-Path $Root "docs/plan-m2/P$n.md"
        if (-not (Test-Path -LiteralPath $file)) {
            throw "Missing M2 source file for verbatim requirement quotes: $file"
        }
        $text = Read-NormalizedUtf8 $file
        $section10 = $text.IndexOf('## 10. Requirement Text')
        if ($section10 -lt 0) {
            throw "$file has no '## 10. Requirement Text' section."
        }
        $matches = [regex]::Matches(
            $text.Substring($section10),
            '(?ms)^\*\*([A-Z]{3}-\d{2}[a-z]?(?:-B)?)\*\* \(([^)]*)\)\n\n> (.+?)(?=\n\n\*\*|\z)'
        )
        foreach ($m in $matches) {
            $id = $m.Groups[1].Value.Trim()
            $texts[$id] = ($m.Groups[3].Value -replace '\s+', ' ').Trim()
        }
    }
    return $texts
}

function Get-M2Lanes {
    param([hashtable]$QuoteById)

    $lanes = @()
    $dot = [string][char]0x00B7

    for ($n = 1; $n -le 8; $n++) {
        $laneId = "P$n"
        $file = Join-Path $Root "docs/plan-m2/$laneId.md"
        if (-not (Test-Path -LiteralPath $file)) {
            throw "Missing M2 lane file: $file"
        }
        $text = Read-NormalizedUtf8 $file
        $headerLine = ($text -split "`n" | Where-Object { $_ -match "^> Lane \*\*$laneId\*\* of 8" } | Select-Object -First 1)
        if (-not $headerLine) {
            throw "$file has no matching lane header ('> Lane **$laneId** of 8 ...')."
        }
        $parts = @($headerLine -split $dot | ForEach-Object { $_.Trim() })
        if ($parts.Count -lt 2 -or [string]::IsNullOrWhiteSpace($parts[1])) {
            throw "$file header does not specify a team member name after separator."
        }
        $member = $parts[1]

        $tableMatches = [regex]::Matches(
            $text,
            '(?m)^\| ([A-Z]{3}-\d{2}[a-z]?(?:-B)?) \| ([^|]+?) \| (Low|Medium|High) \| (\d+) \| ([^|]*?) \| (mandatory|bonus) \|$'
        )
        if ($tableMatches.Count -eq 0) {
            throw "$file has no requirement rows in section 1."
        }

        $requirements = @()
        foreach ($m in $tableMatches) {
            $id = $m.Groups[1].Value.Trim()
            if (-not $QuoteById.ContainsKey($id)) {
                throw "No verbatim quote found in docs/plan-m2/P1..P8.md for $id."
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
                Text       = $QuoteById[$id]
            }
        }

        $lanes += [pscustomobject]@{
            Id           = $laneId
            Member       = $member
            File         = "docs/plan-m2/$laneId.md"
            Requirements = $requirements
        }
    }
    return $lanes
}

$quoteById = Get-VerbatimRequirementTexts
$lanes = @(Get-M2Lanes -QuoteById $quoteById)
if ($lanes.Count -ne 8) {
    throw "Parsed $($lanes.Count) M2 lanes; expected 8."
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
        throw "No M2 issue title for $($req.ID)."
    }
}
foreach ($id in $TitleById.Keys) {
    if (-not $laneOf.ContainsKey($id)) {
        throw "Title map has $id, but no M2 lane owns it."
    }
}

# Validate docs/frontend/routes.csv ------------------------------------------------

$routesCsvPath = Join-Path $Root 'docs/frontend/routes.csv'
if (-not (Test-Path -LiteralPath $routesCsvPath)) {
    throw "Missing docs/frontend/routes.csv."
}
$routes = @(Import-Csv -LiteralPath $routesCsvPath -Encoding UTF8)
if ($routes.Count -eq 0) {
    throw "docs/frontend/routes.csv has no rows."
}

$seenPaths = @{}
$routesById = @{}
foreach ($route in $routes) {
    if ($seenPaths.ContainsKey($route.path)) {
        throw "Duplicate route path in routes.csv: $($route.path)."
    }
    $seenPaths[$route.path] = $true

    if ($route.rendering -notin $AllowedRenderings) {
        throw "$($route.path) has invalid rendering '$($route.rendering)'. Allowed: $($AllowedRenderings -join ', ')."
    }
    if (-not $laneOf.ContainsKey($route.primary_requirement)) {
        throw "$($route.path) cites primary_requirement '$($route.primary_requirement)', which no lane owns."
    }

    $owners = @($route.owner -split '\+' | ForEach-Object { $_.Trim() })
    foreach ($raw in ($route.requirements -split ',')) {
        $id = $raw.Trim()
        if (-not $id) { continue }
        if (-not $laneOf.ContainsKey($id)) {
            throw "$($route.path) cites $id, which no lane owns."
        }
        if ($laneOf[$id] -notin $owners) {
            throw "$($route.path) is owned by $($route.owner) but cites $id from $($laneOf[$id])."
        }
        if (-not $routesById.ContainsKey($id)) {
            $routesById[$id] = @()
        }
        $routesById[$id] += $route
    }
}

foreach ($id in @($routesById.Keys)) {
    $routesById[$id] = @($routesById[$id] | Sort-Object -Property path -Unique)
}

$planIds = @($allRequirements | Select-Object -ExpandProperty ID | Sort-Object)
$coveredIds = @($routesById.Keys | Sort-Object)
$orphanIds = @($planIds | Where-Object { $_ -notin $coveredIds } | Sort-Object)
if ($orphanIds.Count -gt 0) {
    throw "Orphan requirements with no route in docs/frontend/routes.csv: $($orphanIds -join ', ')."
}

function New-M2IssueBody {
    param(
        [pscustomobject]$Requirement,
        [object[]]$RouteList
    )

    $depends = if ([string]::IsNullOrWhiteSpace($Requirement.DependsOn) -or $Requirement.DependsOn.Trim() -eq '-') { 'None' } else { $Requirement.DependsOn }
    $lines = [System.Collections.Generic.List[string]]::new()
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
    $lines.Add('## Frontend Routes & Rendering Strategy')
    $lines.Add('')

    foreach ($r in $RouteList) {
        $primaryTag = if ($r.primary_requirement -eq $Requirement.ID) { ', primary' } else { '' }
        $lines.Add("- [ ] ``$($r.path)`` [**$($r.rendering)**, auth: ``$($r.auth)``$primaryTag] - Consumes: ``$($r.endpoints)``")
    }

    $lines.Add('')
    $lines.Add('## Done when')
    $lines.Add('')
    $lines.Add('- [ ] Rendering strategy matches `docs/frontend/routes.csv` and `docs/adr/0009-rendering-strategy-matrix.md` (no whole-page `"use client"`).')
    $lines.Add('- [ ] Browser requests use relative `/api/*` + `openapi-fetch` types; Server Components forward cookies via `serverApiFetch` (ISR routes stay cookie-free).')
    $lines.Add('- [ ] Forms map Zod + backend `VALIDATION_FAILED` `details[]` per field (`GEN-02`), destructive actions use `<ConfirmDialog />` (`GEN-03`), empty lists show `<EmptyState />` (`GEN-04`).')
    $lines.Add('- [ ] Responsive check passed at `390px`, `768px`, and `1280px` with zero horizontal overflow and tokens matching `frontend/DESIGN.md`.')
    $lines.Add('- [ ] `npm run typecheck && npm run lint && npm run build` passes cleanly in `frontend/`.')
    $lines.Add('- [ ] Branched from latest `develop` (`git checkout develop && git pull origin develop && git checkout -b feature/M2-<ID>-...`), committed daily, synced with `develop`, PR targets `develop` (never commit directly to `main`/`develop`), and `AI_PROMPTS.txt` updated.')
    $lines.Add('')
    $lines.Add("Reference: ``docs/plan-m2/$($Requirement.Lane).md``, ``docs/frontend/routes.csv``, ``docs/frontend-conventions.md``, ``docs/PLAN_M2.md``.")
    return ($lines -join "`n")
}

# Labels: m2, lane, module, kind
$LabelDefs = @()
$LabelDefs += [pscustomobject]@{ Name = 'm2'; Color = '0052cc'; Description = 'Milestone 2 - Next.js frontend' }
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
$LabelDefs += [pscustomobject]@{ Name = 'mandatory'; Color = 'd73a4a'; Description = 'Mandatory requirement' }
$LabelDefs += [pscustomobject]@{ Name = 'bonus'; Color = '0e8a16'; Description = 'Bonus, opened on unlock' }

try {
    $kind = if ($Bonus) { 'bonus' } else { 'mandatory' }
    $selected = @($allRequirements | Where-Object Kind -eq $kind | Sort-Object -Property Lane, ID)
    if ($selected.Count -eq 0) {
        throw "No $kind requirements found."
    }

    $titleOf = {
        param($req)
        "[M2][$($req.Lane)] $($req.ID) - $($TitleById[$req.ID])"
    }
    $labelsOf = {
        param($req)
        $slug = ($req.Module.ToLowerInvariant() -replace '[^a-z0-9]+', '-').Trim('-')
        @('m2', $req.Lane, "module:$slug", $req.Kind)
    }

    Write-Output "Repository:      $Repo"
    Write-Output "Milestone:       $Milestone (due 2026-12-11)"
    Write-Output "Mode:            $(if ($DryRun) { 'DRY RUN - no network calls, nothing created' } else { 'execute' })"
    Write-Output "Issue set:       $kind"
    Write-Output "Issues:          $($selected.Count)"
    Write-Output "Total coverage:  $uniqueIdCount unique IDs, $totalPoints points, $($routes.Count) frontend routes, $($orphanIds.Count) orphan IDs"
    Write-Output "By lane:         $((($selected | Group-Object Lane | Sort-Object Name | ForEach-Object { "$($_.Name) $($_.Count)" }) -join ', '))"
    Write-Output "By module:       $((($selected | Group-Object Module | Sort-Object Name | ForEach-Object { "$($_.Name) $($_.Count)" }) -join ', '))"
    Write-Output "Labels:          $($LabelDefs.Count) total ($($LabelDefs.Name -join ', '))"
    Write-Output "Title format:    [M2][P1] ACC-01 - Registration page with validation and consent"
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
        $sampleRoutes = @($routesById[$sampleIssue.ID])
        Write-Output '--- Sample issue ---'
        Write-Output "Title:  $(& $titleOf $sampleIssue)"
        Write-Output "Labels: $((& $labelsOf $sampleIssue) -join ', ')"
        Write-Output ''
        Write-Output (New-M2IssueBody -Requirement $sampleIssue -RouteList $sampleRoutes)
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
            -f 'description=Milestone 2 - Next.js frontend and integration, due 11/12/2026' 2>&1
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
    $parsedIssues = ($existingJson -join "`n") | ConvertFrom-Json
    foreach ($issue in $parsedIssues) {
        $match = [regex]::Match([string]$issue.title, '^\[M2\]\[P\d\]\s+([A-Z]{3}-\d{2}[a-z]?(?:-B)?)\s+-')
        if ($match.Success) {
            $existingById[$match.Groups[1].Value] = $issue.number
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

        $body = New-M2IssueBody -Requirement $req -RouteList @($routesById[$id])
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
