# AGENTS.md

This file provides guidance to AI CHATBOTS when working with code in this repository.

## Project Structure

This is a monorepo with the Next.js application in the `/server` directory:

```
/poc
├── server/          # Next.js 16 application (all development happens here)
│   ├── app/         # App Router pages and layouts
│   ├── public/      # Static assets
│   └── types/       # TypeScript type definitions
└── client/          # Reserved for future client app (currently empty)
```

## Development Commands

All commands run from the `/server` directory:

```bash
cd server
npm run dev      # Start development server (http://localhost:3000)
npm run build    # Production build
npm run start    # Start production server
npm run lint     # Run ESLint
```

## Tech Stack

- **Next.js 16** with App Router (not Pages Router)
- **React 19** with Server Components
- **TypeScript 5** with strict mode
- **Tailwind CSS 4** for styling
- **ESLint 9** with Next.js rules (flat config)

## IMPORTANT: Team Project & Git Workflow

**This is a collaborative team project with active Git version control. ALWAYS verify the current state before making assumptions.**

### Reality Check Rules
1. **Never Assume**: Don't assume files, features, or code exist based on previous conversations
2. **Always Verify**: Read files and check git status before making changes
3. **Expect Changes**: The codebase changes between sessions due to:
   - Branch switches (`git checkout`, `git switch`)
   - Pull requests being merged
   - Rebasing operations
   - Other team members' commits
   - Code reviews and revisions

### Before Every Task
- **Read the file** you're about to modify to see its current state
- **Check git status** to understand what branch you're on
- **Verify features exist** before referencing or modifying them
- **Don't hallucinate** - if you're unsure whether something exists, check first

### Common Scenarios
- **"But we added that feature earlier..."** → It might be on a different branch or reverted
- **"I thought this file existed..."** → Read it first to confirm
- **"The code should look like..."** → Check the actual current state
- **"We discussed implementing..."** → Verify if it was actually implemented

### Git Context Awareness
- Different branches may have different features
- What exists on `main` may not exist on feature branches
- Pulled changes from remote can introduce new code
- Rebasing can rewrite history and change file states

**When in doubt, READ and VERIFY. Never trust memory over current reality.**

## Key Patterns

- Use `@/*` path alias for imports from the server root
- Server Components by default; add `"use client"` only when needed
- Tailwind CSS utility classes for all styling (configured in `globals.css`)
- Dark mode support via `prefers-color-scheme` media query

## Convention Rules

### Naming Conventions
- **Files**: Use kebab-case for file names (`user-profile.tsx`, `api-client.ts`)
- **Components**: Use PascalCase for React component names (`UserProfile`, `NavigationBar`)
- **Functions**: Use camelCase for function names (`getUserData`, `handleSubmit`)
- **Constants**: Use UPPER_SNAKE_CASE for constants (`API_BASE_URL`, `MAX_RETRIES`)
- **Types/Interfaces**: Use PascalCase with descriptive names (`UserProfile`, `ApiResponse<T>`)

### Code Style
- Use TypeScript strict mode - all types must be explicit
- Prefer `const` over `let`, avoid `var` entirely
- Use async/await over Promise chains
- Destructure props and function parameters when appropriate
- Keep functions small and focused (single responsibility)
- Use template literals for string interpolation

### Import Organization
1. React imports first
2. Third-party library imports
3. Local component imports (using `@/*` alias)
4. Type imports (grouped separately)
5. CSS/style imports last

Example:
```typescript
import { useState } from 'react'
import { NextPage } from 'next'

import { Button } from '@/components/ui/button'
import { UserCard } from '@/components/user-card'

import type { User } from '@/types/user'

import './styles.css'
```

## Behavioral Rules

### When Working with Code
1. **Read Before Modify**: Always read the full file before making changes
2. **Minimal Changes**: Only modify code directly related to the requested task
3. **No Over-Engineering**: Don't add extra features, abstractions, or "improvements" unless requested
4. **Preserve Existing Patterns**: Match the coding style and patterns already in the codebase
5. **Test Awareness**: Consider how changes affect existing functionality

### Security & Best Practices
- Never commit sensitive data (API keys, passwords, tokens)
- Validate user input at component boundaries
- Use Next.js built-in security features (CSP, sanitization)
- Prefer server-side data fetching for sensitive operations
- Use environment variables for configuration

### Prompt and Change Logging
- At the start of each task, acknowledge the user's request and confirm understanding
- Log all prompts received to maintain context awareness in PromptHistory.md
- When making changes, provide a clear and concise summary of:
  - What files were modified
  - What changes were made and why
  - Any breaking changes or dependencies affected
  - Next steps or testing recommendations if applicable
- This helps maintain project continuity across sessions and with multiple team members

### Error Handling
- Handle errors at appropriate boundaries (component, API route, utility)
- Provide meaningful error messages for debugging
- Use TypeScript's type system to prevent errors at compile time
- Log errors appropriately (client vs server context)

### Performance Considerations
- Lazy load components when appropriate using `next/dynamic`
- Optimize images using `next/image`
- Use Server Components for data fetching when possible
- Minimize client-side JavaScript bundles
- Consider using React Suspense for loading states

## File Handling

### Where Files Belong
- **Components**: `server/app/components/` - Reusable UI components
- **Pages**: `server/app/` - App Router pages (using directory structure)
- **API Routes**: `server/app/api/` - API endpoints (route handlers)
- **Types**: `server/types/` - Shared TypeScript type definitions
- **Utils**: `server/lib/` or `server/utils/` - Helper functions and utilities
- **Styles**: `server/app/` - CSS files colocated with components or globals.css
- **Public Assets**: `server/public/` - Static files (images, fonts, etc.)

### Creating New Files
- Always place files in the appropriate directory
- Use consistent naming conventions (see Convention Rules)
- Include proper TypeScript types and exports
- Add necessary imports and dependencies
- Follow the existing file structure patterns

### Modifying Existing Files
- Preserve existing code structure and style
- Don't reformat unrelated code
- Keep changes focused and minimal
- Maintain existing imports and dependencies
- Verify no breaking changes to exports

### Deleting Files
- Ensure no other files depend on the deleted file
- Remove associated imports from other files
- Clean up unused dependencies
- Remove references in configuration files if applicable

## Documentation

### Code Comments
- **When to Comment**:
  - Complex business logic that isn't self-evident
  - Workarounds for bugs or edge cases
  - Public API functions and components
  - Non-obvious performance optimizations

- **When NOT to Comment**:
  - Self-explanatory code
  - Simple getters/setters
  - Code that should be refactored instead

### Component Documentation
For complex or reusable components, include JSDoc comments:

```typescript
/**
 * UserProfileCard displays user information in a card format
 *
 * @param user - The user object containing profile data
 * @param onEdit - Optional callback when edit button is clicked
 * @returns Formatted user profile card component
 */
export function UserProfileCard({ user, onEdit }: UserProfileCardProps) {
  // ...
}
```

### Type Documentation
Document complex types and interfaces:

```typescript
/**
 * Represents a user in the system
 */
export interface User {
  /** Unique identifier */
  id: string
  /** User's display name */
  name: string
  /** User's email address */
  email: string
  /** ISO 8601 timestamp of account creation */
  createdAt: string
}
```

### README Updates
- Update relevant README files when adding major features
- Document new environment variables in README
- Keep installation and setup instructions current
- Document any breaking changes or migration steps

### Changelog Practices
- When making significant changes, note them clearly
- Group related changes together
- Use clear, descriptive commit messages
- Follow conventional commit format when possible:
  - `feat:` for new features
  - `fix:` for bug fixes
  - `docs:` for documentation
  - `refactor:` for code refactoring
  - `test:` for test changes
  - `chore:` for maintenance tasks
