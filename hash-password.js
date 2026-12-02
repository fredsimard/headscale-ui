#!/usr/bin/env node
// Prints the bcrypt hash of a password, for ADMIN_PASSWORD_HASH.
//
//   node hash-password.js                  asks for the password without showing it
//   printf '%s' "$PW" | node hash-password.js   reads it from standard input
//   node hash-password.js '<password>'     still works, but the password is saved in
//                                          shell history and visible in the process list
var bcrypt = require('bcryptjs');
var readline = require('readline');
var Writable = require('stream').Writable;

/**
 * Hashes the password and prints the result on standard output.
 * @param password Plaintext password.
 */
function printHash(password) {
  if (!password) {
    console.error('The password is empty. Nothing was hashed.');
    process.exit(1);
  }
  bcrypt.hash(password, 12, function(err, hash) {
    if (err) { console.error(err); process.exit(1); }
    console.log(hash);
    // On stderr, so a redirected stdout still holds only the hash
    console.error("Put it in .env inside single quotes: ADMIN_PASSWORD_HASH='...' (Docker Compose would otherwise alter the $ parts).");
  });
}

/**
 * Asks one question on the terminal without showing what is typed.
 * @param rl Readline interface whose output is discarded.
 * @param label Prompt text.
 * @param done Receives the answer.
 */
function askHidden(rl, label, done) {
  // Prompts go to stderr so that stdout carries only the hash
  process.stderr.write(label);
  rl.question('', function(answer) {
    process.stderr.write('\n');
    done(answer);
  });
}

/**
 * Asks for the password twice, since a typo cannot be seen, then prints its hash.
 */
function promptForPassword() {
  // Readline echoes each key to its output: sending that nowhere hides the password
  var nowhere = new Writable({ write: function(chunk, encoding, callback) { callback(); } });
  var rl = readline.createInterface({ input: process.stdin, output: nowhere, terminal: true });

  rl.on('SIGINT', function() {
    process.stderr.write('\n');
    process.exit(130);
  });

  askHidden(rl, 'Password: ', function(first) {
    askHidden(rl, 'Repeat password: ', function(second) {
      rl.close();
      if (first !== second) {
        console.error('The two entries differ. Nothing was hashed.');
        process.exit(1);
      }
      printHash(first);
    });
  });
}

/**
 * Reads the password from piped input, without its final line break.
 * @param done Receives the password.
 */
function readStdin(done) {
  var input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', function(chunk) { input += chunk; });
  process.stdin.on('end', function() { done(input.replace(/\r?\n$/, '')); });
}

var argument = process.argv[2];

if (argument !== undefined) {
  console.error('Warning: a password given as an argument is saved in shell history and visible in the process list. Run without arguments to be asked for it instead.');
  printHash(argument);
} else if (process.stdin.isTTY) {
  promptForPassword();
} else {
  readStdin(printHash);
}
