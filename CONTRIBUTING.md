# Contributing to FIT-ARCADE

Thanks for your interest! Bug reports, new games, new motions and research use are all welcome.

## Reporting bugs and asking for help
Open a [GitHub issue](https://github.com/SanketSalviNITK/Fit_Arcade/issues). Please include:
- browser + OS, and whether the camera is built-in or USB;
- what you did, what you expected, what happened;
- any errors from the browser console (F12 → Console).

Questions about using FIT-ARCADE for research are also welcome as issues.

## Development setup
```bash
npm install
npm run dev     # http://localhost:5173 (the camera needs localhost or HTTPS)
npm test        # unit tests (Node >= 22, no camera needed)
```

## Making a change
1. Fork the repository and create a branch from `main`.
2. Keep the code style: plain browser JavaScript, no framework, one module per file in `js/`.
3. Add or update tests in `tests/` for any logic you change (pose → input mapping,
   heart-rate estimation, effort, personalization).
4. Run `npm test` and play the affected game(s) with a webcam.
5. Open a pull request describing the change and how you tested it.

## Adding a game
Games stay unmodified keyboard games; they only declare a key mapping. See
[docs/adding-a-game.md](docs/adding-a-game.md).

## Code of conduct
This project follows the [Contributor Covenant, version 2.1](https://www.contributor-covenant.org/version/2/1/code_of_conduct/).
Be respectful and constructive. Report unacceptable behaviour by opening an issue or
contacting the maintainer through GitHub.
