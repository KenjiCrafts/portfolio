# Kenjicrafts Portfolio

## Setup (linux)

### 1. Install system basics

```bash
sudo apt update
sudo apt install -y curl git ca-certificates build-essential
```

### 2. Install Node.js

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

Check versions:

```bash
node -v
npm -v
```

### 3. Clone the repository (once)

```bash
git clone https://github.com/KenjiCrafts/portfolio.git
cd portfolio
```
### 4. Install project dependencies

```bash
npm install
```

### 5. Build CSS (new termminal)

```bash
npm run build
```

(compiles `input.css` → `output.css`)

### 6. Run the site locally

Dev mode (auto-rebuild CSS + local server):

```bash
npm run dev
```

Or serve only:

```bash
npm run serve
```

## Edit content

- Portfolio text, sections, projects, ...: `js/projects.js`
