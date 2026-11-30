#!/usr/bin/env node
// Checks commit messages and branch names against the git rules
// (same as revoockv-flutter-clean-arch):
//   commit:  [TYPE-NUM] short description     e.g. [FEAT-001] add user profile entity
//            [RELEASE-X.Y.Z] description       e.g. [RELEASE-1.3.0] merge into main
//   branch:  <type>/<num>-<kebab-name>, release/X.Y.Z, main, develop
//
// Usage:
//   node scripts/check-git-rules.mjs --message-file .git/COMMIT_EDITMSG
//   node scripts/check-git-rules.mjs --range origin/develop..HEAD
//   node scripts/check-git-rules.mjs --branch feature/001-user-profile
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const TYPES = ['FEAT', 'FIX', 'REFACTOR', 'DOCS', 'TEST', 'STYLE', 'HOTFIX'];
const COMMIT = new RegExp(
  `^\\[(?:(?:${TYPES.join('|')})-\\d{3,}|RELEASE-\\d+\\.\\d+\\.\\d+)\\] [a-z0-9].*\\S$`,
);
const BANNED = /^\[[^\]]+\] (fix|wip|stuff|update)$/i;
const BRANCH =
  /^(?:main|develop|release\/\d+\.\d+\.\d+|(?:feature|fix|refactor|docs|test|style|hotfix)\/\d{3,}-[a-z0-9]+(?:-[a-z0-9]+)*)$/;
const MAX_SUBJECT = 72;

function subjectErrors(subject) {
  const errors = [];
  if (!COMMIT.test(subject)) {
    errors.push('must look like "[TYPE-NUM] lower-case imperative description"');
  }
  if (BANNED.test(subject)) {
    errors.push('description is too vague');
  }
  if (subject.length > MAX_SUBJECT) {
    errors.push(`subject is ${subject.length} characters, at most ${MAX_SUBJECT}`);
  }
  return errors;
}

function report(label, errors) {
  for (const error of errors) {
    console.error(`✖ ${label}: ${error}`);
  }
  return errors.length;
}

const [mode, value] = process.argv.slice(2);
let failures = 0;

if (mode === '--message-file') {
  const subject = readFileSync(value, 'utf8').split('\n')[0].trim();
  failures += report(`"${subject}"`, subjectErrors(subject));
} else if (mode === '--range') {
  const log = execFileSync('git', ['log', '--format=%h %s', value], { encoding: 'utf8' });
  for (const line of log.split('\n').filter(Boolean)) {
    const [hash, ...rest] = line.split(' ');
    const subject = rest.join(' ');
    failures += report(`${hash} "${subject}"`, subjectErrors(subject));
  }
} else if (mode === '--branch') {
  failures += report(
    `branch "${value}"`,
    BRANCH.test(value) ? [] : ['must be <type>/<num>-<kebab-name>, release/X.Y.Z, main or develop'],
  );
} else {
  console.error('Usage: check-git-rules.mjs --message-file <file> | --range <a..b> | --branch <name>');
  process.exit(2);
}

if (failures) {
  console.error('\nSee "Git rules" in README.md.');
  process.exit(1);
}
console.log('✔ git rules');
