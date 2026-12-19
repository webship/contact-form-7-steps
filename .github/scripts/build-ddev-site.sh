#!/usr/bin/env bash
# Builds the site the suite runs against: the latest WordPress with the free Contact Form 7 plugin in a DDEV project
# of type wordpress, the way a site gets its forms:
#   - Contact Form 7 from the plugin directory, with pretty addresses;
#   - the default block theme (Twenty Twenty-Five), or the theme THEME names;
#   - the accounts of the suite, each with its role: the administrator, an editor (who may edit the forms) and an
#     author (who may only read the list of forms);
#   - the test content (site/form-site.php): the plugin's own first form on the page "Contact", and the event
#     registration form (a field of each kind, its two mails and its messages) on the page "Event registration".
#
# The site's mail goes to the project's mail catcher (Mailpit, https://<project>.ddev.site:8026), where the mail
# steps read it.
#
# Settings (environment variables, all optional):
#   PROJECT_NAME          the DDEV project name                                 (default contactform7steps)
#   SITE_DIR              the project folder                                    (default a new temporary folder)
#   WORDPRESS_VERSION     the WordPress release                                 (default latest)
#   CONTACT_FORM_7_VERSION  the plugin's release, from the plugin directory     (default the latest stable)
#   PHP_VERSION           the PHP of the web container (8.3 or later: the plugin asks for it)  (default 8.4)
#   THEME                 a theme of the theme directory to activate            (default: the theme WordPress installs with)
#   SITE_TITLE            the name of the site                                  (default Webship Events)
#   MEMORY_LIMIT          a memory cap for the web and db containers, e.g. 1g   (default none)
#   START_LOCK            a lock file: `ddev start` runs under `flock -x` on it (machines with several builds at once)
#   RESET_ONLY            1: build nothing; put the forms in SITE_DIR back as the build left them, after a run that was
#                         stopped half way
#   COUNTS_ONLY           1: build nothing; print the counts a test run must leave as it found them
#
# The accounts are configuration: this script creates them and cucumber.js names them; the features never create or
# delete an account. Each is named after its role, with one password:
#   administrator  dD.123123ddd  administrator of the site (the installer's account): every form and the integrations
#   editor         dD.123123ddd  an editor: adds, edits, copies and deletes forms
#   author         dD.123123ddd  an author: reads the list of forms, edits none
#
# Nothing is installed that is paid or needs an account.
set -euo pipefail
# No command of the build reads a terminal: a container command waits forever on an open stdin pipe.
exec < /dev/null

PROJECT_NAME="${PROJECT_NAME:-contactform7steps}"
WORDPRESS_VERSION="${WORDPRESS_VERSION:-latest}"
CONTACT_FORM_7_VERSION="${CONTACT_FORM_7_VERSION:-}"
PHP_VERSION="${PHP_VERSION:-8.4}"
THEME="${THEME:-}"
SITE_TITLE="${SITE_TITLE:-Webship Events}"
MEMORY_LIMIT="${MEMORY_LIMIT:-}"
PASSWORD='dD.123123ddd'
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SITE_DIR="${SITE_DIR:-$(mktemp -d)}"

# The forms and the pages that show them, saved with the plugin's own functions (site/form-site.php).
form_site() {
  cp "$REPO_DIR/site/form-site.php" .webship-form-site.php
  ddev wp eval-file .webship-form-site.php "$@"
  rm -f .webship-form-site.php
}

mkdir -p "$SITE_DIR"
cd "$SITE_DIR"

if [ "${RESET_ONLY:-}" = "1" ]; then
  form_site reset
  echo "The forms are back as the build left them."
  exit 0
fi

if [ "${COUNTS_ONLY:-}" = "1" ]; then
  form_site counts
  exit 0
fi

# Node.js 24, the line the workspace builds run.
ddev config --project-type=wordpress --docroot="" --project-name="$PROJECT_NAME" --php-version="$PHP_VERSION" --nodejs-version=24
if [ -n "$MEMORY_LIMIT" ]; then
  cat > .ddev/docker-compose.memory.yaml <<YAML
# The memory cap of the containers of this project.
services:
  web:
    mem_limit: ${MEMORY_LIMIT}
  db:
    mem_limit: ${MEMORY_LIMIT}
YAML
fi
if [ -n "${START_LOCK:-}" ]; then
  flock -x "$START_LOCK" ddev start -y
else
  ddev start -y
fi
SITE_URL="$(ddev describe -j | python3 -c "import json,sys; print(json.load(sys.stdin)['raw']['primary_url'])")"

ddev wp core download --version="$WORDPRESS_VERSION"
ddev wp core install --url="$SITE_URL" --title="$SITE_TITLE" \
  --admin_user=administrator --admin_password="$PASSWORD" --admin_email=administrator@example.com --skip-email
ddev wp rewrite structure '/%postname%/'
ddev wp user update administrator --display_name="Administrator Test" --first_name=Administrator --last_name=Test > /dev/null

if [ -n "$THEME" ]; then
  ddev wp theme install "$THEME" --activate
fi

# The plugin; its activation makes its first form ("Contact form 1").
ddev wp plugin install contact-form-7 ${CONTACT_FORM_7_VERSION:+--version="$CONTACT_FORM_7_VERSION"} --activate

# The accounts of the suite (the installer's account is the administrator).
ddev wp user create editor editor@example.com --role=editor --display_name="Editor Test" --user_pass="$PASSWORD" --porcelain > /dev/null
ddev wp user create author author@example.com --role=author --display_name="Author Test" --user_pass="$PASSWORD" --porcelain > /dev/null

form_site content
ddev wp rewrite flush

if [ -n "${GITHUB_ENV:-}" ]; then
  echo "LAUNCH_URL=$SITE_URL" >> "$GITHUB_ENV"
fi
echo "Built the forms at $SITE_URL: WordPress $(ddev wp core version), Contact Form 7 $(ddev wp plugin get contact-form-7 --field=version), theme $(ddev wp option get stylesheet), PHP $(ddev exec php -r 'echo PHP_VERSION;')"
