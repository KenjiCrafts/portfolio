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

```bash
npm run edit
```

Opens the site in your browser, ready to edit (it works without `npm install`):

- Click any text to change it. Select words in a project's text to turn them into a link.
- Drop images or videos on a project, the banner, the photo or a gamejam. Drag thumbnails to reorder them.
- Drop graphics on **Add project** to start a new project with them.
- Changes save by themselves. **Publish** sends the texts and graphics to GitHub, which updates the site.

Graphics stay in `img/` at full quality. The editor also makes a light copy of each in `img/web/` and lists them in
`js/media.js`: the page shows the light copies, and clicking an image opens the original.
After adding graphics by hand, open the editor once to make their copies.

Earlier versions and deleted graphics are kept in `.editor-backup/`, on your computer only.
The editor lives in `editor/` and is not part of the published site.

You can still edit `js/projects.js` by hand.
