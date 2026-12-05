# Testing

> **Kind: Look up.** Where this fits: [map of all the docs](README.md).

Tests are small programs that check the website still behaves as expected. They run on your
laptop and on every pull request that changes the website.

## Run them

| To | Command |
|---|---|
| Run every test | `npm test` |
| Re-run while you edit | `npm run test:watch` |
| See how much code the tests reach | `npm run test:coverage` |
| Run one file | `npm test -- path/to/file.test.ts` |
| Run tests whose name matches | `npm test -- --testNamePattern="part of the name"` |

## Where they are

| Place | What is in it |
|---|---|
| `src/__tests__/` | Most tests, grouped like the code they check |
| `src/test-utils/jest.setup.js` | Setup that runs before the tests |
| `src/test-utils/test-utils.tsx` | A helper for drawing components in tests |
| `jest.config.js` | Test settings, including the coverage limits |

The tool that runs them is **Jest**. **React Testing Library** helps test what a visitor sees.

## Coverage

**Coverage** is the share of the code that the tests run. `jest.config.js` sets a minimum, and
`npm run test:coverage` fails below it. The limits are low on purpose so that they only ever go
up. Do not lower them to make a check pass: add a test.

## Writing a test

1. Test what the user or caller sees, not how the code is written inside.
2. Replace outside services (database, email, other websites) with stand-ins, called **mocks**.
3. Name the test after the behaviour: `returns 400 when the email is missing`.
4. When you fix a bug, first write a test that fails because of it.

To learn the style used here, open a test next to the code you are changing and copy its shape.

## Words

**Test suite:** one test file. **Mock:** a pretend version of something, so a test does not need
the real one.
