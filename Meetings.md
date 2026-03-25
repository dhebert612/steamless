# Meetings

## 2026-02-09

### Planning
Product owner: Marco <br>
Scrum master: David

### What we'll do before next meeting
1. Auth/steam login (Andrew)
2. Browse games (Marco)
3. Database dev/prod (David)
4. Deploy (Byron)
5. Profile (Byron)
6. Gitlab CI (Byron)
7. Game description (basic info) (Andrew)
8. Comment for game description (David)

### Issues
1. Linking steam how to store token
2. Creating a container for dev database.

## 2026-02-11

### What we did
1. started working on home page
2. Started working on pipeline and auto deployment
3. Login Authentication
4. Start database Scheme

### What we'll do before next meeting
Continue working on current tasks.

### Issues
1. Small issue in the pipeline

## 2026-02-11

### What we did
Finished database setup
Finish CI/CD
Finish Steam Login
Continue on home page
Continue on game description page

### What we'll do before next meeting
Start comment/review section for game description page
Start profile page
Finish in progress pages

### Issues
CI/CD:
-502 errors, containers stopping
-app config forces restart before deployment
-node_modules files absent from dependencies
-infinite polling in deployment stage
-validate and build to be put into 1 stage
-allow workflow rules for validate and build for feature branches

## 2026-02-16

### What we did
In game description page we added achievements, game bundles, and similar games.
Auto deployment finished
finished search bar
started comments api endpoints

### What we'll do before next meeting
Connect search bar to the database for all games
start user profile
start react commenting feature


### Issues
prisma undefined graph property fixed by upgrading npx prisma client from 7.0 to 7.4

## 2026-02-18

### What we did
Finish profile page
Finish Home page
Finish comment feature including tests

### What we'll do before next meeting
Merge profile feature including test
Merge home feature including test
Finish browse page

### Issues
No major issues other then rebasing

## 2026-02-25

### What we did
Fill out Issue board for Sprint 2
Set up local DB, but not blob storage

## Issues
Ran into issue with localDB setup, but is now fixed

## What we're working on
Optimize pipeline
Caching DB queries with Redis
Finish online status/last logged in
Start charts
Start Average Hours played for game

## 2026-02-26

### What we did
Display average time users play individual games
CI pipeline file
Online/offline status
User Game stats and achievements vs global
Game specific stats
Comparing friends stats

## Issues
Discussing how we want to go about caching
Displaying test coverage in MRs

## What we're working on
Basic Cache setup
Reactions for comments, games, profiles
Compare page with different analytical charts
Comparing players achievements and game specific stats

## 2026-03-02

### What we did
Changed Redis caching to Next caching
Add more CI/CD coverage tests so that it appears in analytics
Finish Reactions, just need to modify DB schema
Finished Game achievements in Profile
Added some basic graphs and charts

## Issues
Caching bug on Azure. Can't find .next file
Unique keys for reactions. Ended up dropping

## What we're working on
Change DB for deployment/production.
Adding to the feed. (Friends comments/reactions)
Finishing up some basic charts
Adding value of profile to profile page.

## 2026-03-04

### What we did
Merged reactions
Good progress on feed (reactions/comments/recommendations)
Finish all stats on profile
Fixed issue with Redis caching

## Issues
Redis caching (Fixed)

## What we're working on
Finish tests and implementations on Stats page
Implement CSS changes (UI)

## 2026-03-09 

David: 
-Fix the scroll to the feed page 

Andrew: 
-Adding a table to the DB 

Marco: 
-Fixing the CSS bugs 

Byron: 
-Looking at ML algos 

# Issues 
- Production Images not showing 

### 3/12/2026 

## What we did and/or currently working on
- CSS Styling 
- Fix price issues 
- Started the feed page fixes 
- Looking at ML algorithms 
- Did some mutation testing to our API routes

## Issues 
- Production bugs, images not showing 
- Some of the CSS have not been applied correctly  

## What are we going to do  
- David will takeover API endpoints 
- Get started to the ML algorithms and what we want to send to the AI or algo 
- Byron am taking over the feed scrolling issue  

## 2026-03-23 

### What we did 
- Fix problems in production images not loading 
- Optimize some queries 
- Fixed CSS in the Game Page 
- Refactored the Session Provider for logging in 
- Fix whitespace scroll 

### Issues 
- Graph prediction (Dependent on ML)
- Pros & Cons for API endpoints

### What are we doing to do 
- Predictions 
- ML algorithmn 
- e2e testing  

## 2026-03-25 

### What we did 
- Predicting upcoming games 
- Finished converting the metrics for min/hours/day and added vulnerability scannning 
- Playtime prediction 
- Suggestion List / Quiz 

### Issues 
- The SteamAPI doesn't have an endpoint for upcoming games, SteamSpy doesn't work either
- SteamSpy doesn't have average session just average time played 
- Working on friends prediction, does't work if friends profile is private 


### What are we going to do 
- Try to finish the friends prediction 
- Optimizations 
