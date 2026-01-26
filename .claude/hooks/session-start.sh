#!/bin/bash
# Claude Code Web session initialization for learn-motia

# Skip if not running in Claude Code Web
if [ "$CLAUDE_CODE_REMOTE" != "true" ]; then
  exit 0
fi

echo "=== Learn Motia Environment Setup ==="

# Install gh CLI if not present
if ! command -v gh &> /dev/null; then
  echo "Installing gh CLI..."
  GH_VERSION="2.63.2"
  curl -sL "https://github.com/cli/cli/releases/download/v${GH_VERSION}/gh_${GH_VERSION}_linux_amd64.tar.gz" | tar xz
  mv gh_${GH_VERSION}_linux_amd64/bin/gh /usr/local/bin/
  rm -rf gh_${GH_VERSION}_linux_amd64
  echo "[OK] gh CLI installed"
else
  echo "[OK] gh CLI already installed"
fi

# Authenticate gh with GITHUB_TOKEN
if [ -n "$GITHUB_TOKEN" ]; then
  echo "$GITHUB_TOKEN" | gh auth login --with-token 2>/dev/null
  echo "[OK] gh authenticated"
else
  echo "[WARN] GITHUB_TOKEN not set - gh commands may fail"
fi

# Configure git user from GitHub token owner
if command -v gh &> /dev/null && gh auth status &> /dev/null; then
  GH_USER_NAME=$(gh api user --jq '.name // .login' 2>/dev/null)
  GH_USER_EMAIL=$(gh api user/emails --jq '.[] | select(.primary == true) | .email' 2>/dev/null)
  if [ -n "$GH_USER_NAME" ] && [ -n "$GH_USER_EMAIL" ]; then
    git config --global user.name "$GH_USER_NAME"
    git config --global user.email "$GH_USER_EMAIL"
    echo "[OK] git user: $GH_USER_NAME <$GH_USER_EMAIL>"
  else
    echo "[WARN] Could not retrieve GitHub user info for git config"
  fi

  # Setup SSH signing for verified commits (learn-motia specific key)
  if ! command -v ssh-keygen &> /dev/null; then
    apt-get update -qq && apt-get install -y -qq openssh-client > /dev/null 2>&1
  fi
  SIGNING_KEY="$HOME/.ssh/learn_motia_signing_key"
  if [ ! -f "$SIGNING_KEY" ] && command -v ssh-keygen &> /dev/null; then
    mkdir -p "$HOME/.ssh"
    # Remove previous learn-motia signing key from GitHub (keep only one)
    OLD_KEY_ID=$(gh api user/ssh_signing_keys --jq '.[] | select(.title == "Claude Code Web - learn-motia") | .id' 2>/dev/null | head -1)
    if [ -n "$OLD_KEY_ID" ]; then
      gh api -X DELETE "user/ssh_signing_keys/$OLD_KEY_ID" 2>/dev/null
    fi
    ssh-keygen -t ed25519 -f "$SIGNING_KEY" -N "" -C "claude-code-web-learn-motia" -q
    gh ssh-key add "${SIGNING_KEY}.pub" --type signing --title "Claude Code Web - learn-motia" 2>/dev/null
    echo "[OK] SSH signing key registered on GitHub"
  fi
  git config --global gpg.format ssh
  git config --global user.signingkey "$SIGNING_KEY"
  git config --global commit.gpgsign true
  echo "[OK] git commit signing enabled (SSH)"
fi

# Display environment summary
echo ""
echo "Environment ready:"
echo "  - gh: $(gh --version 2>/dev/null | head -1 || echo 'not installed')"
echo "  - bun: $(bun --version 2>/dev/null || echo 'not installed')"
echo "  - node: $(node --version 2>/dev/null || echo 'not installed')"
