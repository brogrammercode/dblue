# Repository Guidelines

## Project Structure

This directory starts empty. When adding the first module, document where its source, tests, and any assets live in the root README. Choose a layout that follows the project's framework or language conventions. Keep test fixtures close to the tests that use them, and document where generated files belong.

## Build, Test, and Development

There are currently no build, test, or local run commands. When introducing tooling, document the exact commands to install dependencies, start the project locally, build it if applicable, and run checks. Include required tool versions and any setup steps a contributor needs from a fresh checkout.

## Coding Style and Naming

Follow the conventions of the language and framework used by each module. Once a formatter or linter is configured, use it for indentation, formatting, and naming rules it enforces. Match nearby code and use descriptive names for files, modules, and functions.

## Testing

Add regression tests for bug fixes and cover the expected behavior of new features once a test runner is available. Use the runner's file naming conventions so it discovers tests automatically. Document how to run the full suite and individual tests. Record any coverage threshold when the project adopts one.

## Commits and Pull Requests

Use short, imperative commit subjects such as `Add configuration validation`. In pull requests, explain the change and how you verified it. Link related issues when available and include screenshots for visible interface changes.
