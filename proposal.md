## Identification
- Andrew Marks
- Byron Yulun Yang
- David Alexandre Hébert Aguilar	
- Marc-Olivier Carrier-Favreau

## Project Summary
Software company name: Byron Inc. 

Official project name: Steamless

Project's internal codename: Vapor 

Project Summary: Steamless is a game discovery and analytics platform that helps mainly PC gamers find games of all genres and hopefully their next favorite game through personalized recommendations, trend insights. The platform aggregates data from Steam's API and presents it through interactble interfaces designed to avoid the massive Catalog that is Steam (a platform with over 120k games). 

Steam's massive catalog can be a pain for gamers:
- There's too many games to choose from, and gamers don't know what they want in the end 
- They don't know whether the game they want offers good value for money 
- Reviews, playtime data, and recommendations are sometimes not all available on the same platform (Steam) 

Solution: 

We address these problems with the following elements: 

- Guided Discovery (A platform that can learn your preferences, through simple questions (i.e Recommendations quiz))

- We calculate certain metrics to help users choose games like cost per hour of entertainment, average playtime, review sentiment etc. 

- Analytics table that combines trending games, personalized recommendations and so on... 

- ML for predictions and recommendations.

Technology Stack: 

Frontend: Next.js (React based framework)<br>
Database: PostgreSQL<br>
Cache: Redis<br>
Language: TypeScript<br>

External APIs: <br>
[Games-popularity.com](https://games-popularity.com/api-docs) <br>

[Steam API](https://steamcommunity.com/dev)<br>
Provider: Valve Corporation <br>
Documentation: stemacommunity.com/dev<br>
Cost: Free (100k calls per day)<br>

Libraries:
- Front-end testing: [React Testing Library](https://testing-library.com/docs/react-testing-library/intro/) + [jest](https://jestjs.io/)
- ORM: [Prisma](https://www.prisma.io/)
- End-to-End testing: [Playwright](https://playwright.dev/)
- Backend testing: [Mock Service Worker](https://mswjs.io/) + [jest](https://jestjs.io/)
- Styling: [shadcn](https://ui.shadcn.com/docs/installation/next)

Datasets: 

1. Steam Games Catalog 
Source: Kaggle, Steam Games Dataset by Martin Buskos 
URL: https://www.kaggle.com/datasets/fronkongames/steam-games-dataset 
Format: CSV/JSON

2. Steam Games Dataset updated as of May 2024 by RitikSaran 
URL: github.com/RitikSarang/steam-games-dataset-may2024 
(Includes Average playtime, review score %, recommendations peak CCU etc.) 

3. Steam Games Metadata and Player Reviews (2020–2024) 
Author: Hisham Abdelqader 
URL: https://data.mendeley.com/datasets/jxy85cr3th/2 
The central research hypothesis behind this work suggests that specific characteristics of video games, such as genre, pricing, and supported platform, are closely associated with trends in user sentiment and review volume. Understanding these patterns can contribute to predictive models of game reception and improve design and marketing strategies for future releases. 

Competitive Analysis: 

SteamDB: Databse explorer, price history, technical metadata, developer-focused, does not give recommendations, the interface is also data-heavy/techincal, not consumer-friendly 

Steam Store: Official marketplace, overwhelming catalog, no value metrics

Steam 250: Curated rankings using weighted algos. 
Static rankings only, no personaization 

Steamless (our product): Will differentiate itself with 
-Recommendation Quiz 
-Value Sores 
-Unifidied Dashboards
-Game comparisons 
-Personal Analytics
-Consumer-Friendly UX 





## User Profiles

<!-- TODO: Identify at least 2–3 target user personas for the project
    For each persona:
        Write a persona description (name, importance, needs, goals, desires, broad goal).
        Define at least 2 user stories describing how they use the software.
        Map each user story to at least one clear, precise feature.
        Use personas and user stories to prioritize features and guide development decisions.
        Include all relevant user types (e.g., admins, moderators).
        Revise personas as the project evolves.
-->

### User persona 1
**Persona description**: Game browser <br>
**Name**: Alex<br>
**Importance of users corresponding to this persona**: Very High - 75% of users<br>
**Broad goal**: Find new games to add to my catalogue<br>

User stories:
- As a game browser, I want to be recommended games based on my taste.
	- Recommendation Quiz
    - Suggestions list
- As a game browser, I want to see what are the popular games that I can purchase.
	- Home highlight games
- As a game browser, I want to look up games, so that I can find specific titles or genres I'm interested in.
	- Search bar
	- Filter
	- Sort
- As a game browser, I want to see game details, so that I can learn more about a game before purchasing.
	- Game details page
	- Comments
- As a game browser, I want to see if a game will be worth buying.
	- Prediction of play time
	- Value score (price vs. playtime)
### User persona 2
**Persona description**: Social gamer<br>
**Name**: Vincent<br>
**Importance of users corresponding to this persona**: Moderate - 10% of users<br>
**Broad goal**: See friend stats and comments<br>

User stories:
- As a social gamer, I want to access my steam friend list, so that I can see what my friends are playing and when they're online.
	- Steam account connection
	- Friend status
	- Last logged in
- As a social gamer, I want to see what games my friends are recommended and what they think of them.
	- Shared recommended games
	- Commenting
- As a social gamer, I want to see how much time a friend will play a game.
	- Play time prediction
	- Achievement completion prediction
- As a social gamer, I want to discuss games and predictions with friends.
	- Comments feature
	- Reactions
	- Highlight game to friends
### User persona 3
**Persona description**: Stats enjoyer<br>
**Name**: Lucy<br>
**Importance of users corresponding to this persona**: Moderate - 10% of users<br>
**Broad goal**: See account metrics, game metrics and discuss.<br>

User stories:
- As a stats enjoyer, I want to see my account metrics.
	Account metrics 
	- Best value game (price vs. playtime)
	- Favourite genres
	- Average play time (general, by genre, by tag)
- As a stats enjoyer, I want to compare my stats to global averages and friends.
	- Friend list with toggle stats columns
	- Global stats for given game in profile
### User persona 4
**Persona description**: Journalist<br>
**Name**: Rose<br>
**Importance of users corresponding to this persona**: Few - 5% of users<br>
**Broad goal**: See game trends <br>

User stories:
- As a journalist, I want to see what games are trending and why, so that I can write informed articles about the gaming industry.
	- Current player count
	- Average hours played
	- Trending page
- As a journalist, I want to see how an unreleased game will perform, so that I can provide predictive analysis and coverage.
	- Player count prediction
	- Player retention prediction


## Mockups

<!-- TODO: Create at least 3 UI mockups/sketches that represent your application’s interfaces.
    Ensure mockups correspond directly to features defined in the User Profiles section.

    For each mockup:
        Insert the image (photo, scan, or digital mockup).
        List which features are shown and where they appear in the UI.
        Indicate which user persona(s) the mockup supports.
        Clearly show or describe any different UI states (e.g., empty state, viewing vs editing).
        Optionally annotate the mockup directly (e.g., arrows, labels).

    Produce additional mockups as needed to cover the application’s main flows
    (e.g., main UI, search UI, details page, admin/moderator views).

    Ensure all mockups are clear and legible:
        Good lighting and straight-on photos if hand-drawn.
        Prefer scanners or digital tools (e.g., Figma, Pencil).

    Organize mockups by screen type and include a feature list for each.
-->
### Home page
![Home Page](/wireframes/Home.drawio.png)

List of features presented:
* Browse
* Quiz link
* Top games

### Browse page
 ![Browse page](/wireframes/Browse.drawio.png)

 List of features presented:
* Browse
* sorting/filtering
* selecting games

### Game description page
 ![Game description](/wireframes/Game.drawio.png)

 List of features presented:
* Game information (description, cover image, price)
* Game statistics provided by our API
* Commenting system for games
* Prediction for unreleased games

### User profile page
 ![User profile](/wireframes/Profile.drawio.png)

 List of features presented:
* User profile picture
* User friends list
* User game data
* link to steam account
* Commenting system on user profiles

### Compare games page
![Compare games](/wireframes/Compare.drawio.png)

List of features presented:
* Selecting games
* comparing games based on a topic

### Games report
![Games report](/wireframes/Report.drawio.png)

List of features presented:
* Overall steam games statistics
* View predictions
