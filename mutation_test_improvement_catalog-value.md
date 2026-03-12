# Mutation Test Improvement  `app/api/profile/catalog-value/route.ts`

## Code Coverage Result

![GitLab Code Coverage](gitlab_test_coverage.png)

The GitLab CI pipeline reports a unit test code coverage average of 86%-87% on the staging branch. It doesn't say if the tests are actualy catching bugs though, just what lines are being covered. 

## Mutation Testing Result Full Project 

![Mutation Test Before (All Files)](mutation_test_before.png)

The full-project Stryker run shows a 16% mutation score. This means most tests execute without evaluating the actual outputs. 

## Mutation Testing Result Before For catalog-value

![Before Improvement](before_improvement_test_catalog-value.png)

Mutation Score of 52%, 24 killed, 22 survived. 

## Tests to Improve

1. Empty array branch not tested: Only null was tested for the !owned || owned.length === 0. The empty array [] path was never exercised, so boundary mutations on === survived.

2. No error/catch path test: The entire catch blockl is untested. Mutations to the 500 status code, error message string, and console.error call all survived.

3. Cache-Control headers never asserted: Both the empty-library and success response set Cache-Control headers, but no test checked them. All string literal mutations in headers survived.

4. No negative price test: The p > 0 guard was only tested with 0 and positive values. Mutations like p < 0 survived.


5. No rounding test: Math.round(totalValue * 100) / 100 was never exercised with a value that actually needs rounding, so mutations to * 100, / 100, and Math.round survived. 

6. Prisma call arguments never verified: prisma.game.findMany is mocked, mutations to where, select, id: true, price: true all survived because no test asserted the mock was called with the correct arguments.

## Link to MR Containing Test Improvement 

https://gitlab.com/dawson-cst-cohort-2026/620/section-3/team-1/steamless/-/merge_requests/64 

## Mutation Testing Result (After Improvement)

![After Improvement](improvement_test_catalog-value.png)

Mutation Score 95%, 44 Kille, 2 Survived, 

### Tests Added

Tests Added / Mutation that it kills: 

Empty array [] returns zero value -> owned.length === 0 boundary mutations 

Cache-Control header assertions (on null, empty, success) -> String literal mutations on both headers

Prisma findMany called-with assertion -> where, select, in: appIds object mutations 

Negative price exclusion test -> p < 0

Error path: Steam API throws 500 ->  Catch block: status code, error string 

Error path: Prisma throws 500 -> Same catch block mutations 

## Reflection Questions

### How do your tests validate the functionality of your product?

The tests validate the catalog-value API by covering missing inputs, empty/null responses, price filtering, roundeed precisionss, and error handling. Each test mocks the external dependencie, Steam API and Prisma, to isolate the route logic and asserts on the response status, JSON body, and headers. This ensures the endpoint behaves correctly for all all inputs including the edge cases. 

### Do you have sufficient code coverage?

Yes we have a near 90% code coverage on GitLab. 

### What does your code coverage result indicate about test quality?

Code coverage checks which lines are covered but not if they're actuall being evaluated. The original test suite had reasonable line coverage but only a 52% mutation score (for the catalog-value API). This means the tests were running but not asserting.

### What did the mutation testing show about test quality?

Mutation testing revealed that half the mutants survived the original tests. The tests ran the code but did not assert on some outputs like headers, error messages, status codes etc. This means test coverage does not equal to test quality. 

### How can you ensure in the future quality tests are being written?

1. Assert on all outputs: status codes, response bodies, headers.
2. Test boundary conditions: empty arrays vs null, zero vs negative values. 
3. Verify mock interactions: assert that mocked functions are called with the expected arguments, not just that they return values.


