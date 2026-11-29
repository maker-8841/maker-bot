#!/bin/sh
set -eu
npm install
npm test
exec npm start
