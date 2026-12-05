# Admin CV page: implementation plan

**Spec:** ../specs/2026-12-05-admin-cv-page-design.md
**Constraints:** public repository (no CV files committed); existing classes and admin
primitives only; tests first; no Co-Authored-By lines; ask before a pull request.

1. **Rules and storage.** `src/lib/cv.ts` (`MAX_CV_BYTES`, `isPdf`, `cvKey(name, taken)`,
   `cvHref`), optional cache header on `putObject`. Tests: `src/__tests__/lib/cv.test.ts`.
2. **Data and API.** `Cv` model and migration; `/api/admin/cvs` (GET, POST) and
   `/api/admin/cvs/[id]` (PUT file, PATCH fields or move, DELETE).
   Tests: `src/__tests__/api/admin-cvs.test.ts`.
3. **Screens.** `/admin/cvs`, public `/cv`, menu entries, buttons point to `/cv`.
4. **Footer location.** Editable "Footer" page; every footer reads the saved value.
5. **Docs and checks.** Docs 10, design guide; tsc, eslint, jest, build, browser check.

**Review focus:** a non-PDF renamed `.pdf`; two CVs with the same name; a failed upload
leaving a broken row; replacing a file and still seeing the old one; every CV hidden.
