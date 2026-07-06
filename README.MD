# Syntra

**Syntra** is an open-source, lightweight forum platform designed for simplicity, performance, and easy deployment.
Its goal is to provide a reliable foundation for creating community forums while remaining easy to install, configure, and maintain.

---

## Features

- **User Authentication**
  - Secure sign up and login system with hashed passwords and expiring session tokens.
- **Content Feed**
  - Create, publish, and browse posts across categorized threads.
- **Interaction System**
  - Comment on posts and react with likes.
- **User Profiles**
  - Dedicated and customizable profile pages (avatar, bio, links).
- **Admin Panel**
  - Manage site settings, users, threads, and browse the database from a single dashboard.
- **Flexible Captcha**
  - Choose between the built-in local captcha, Cloudflare Turnstile, hCaptcha, or Google reCAPTCHA.
- **Session Control**
  - Configurable session duration, plus the ability to disconnect all sessions or force-reset a user's sessions.
- **Database Integration**
  - Simple, file-based, reliable database structure — no external database server required.
- **Easy Deployment**
  - Optimized for quick installation on Debian-based Linux servers.

---

## Installation

### Requirements

Before installing Syntra, ensure your server includes the following:

- Debian (or another Debian-based Linux distribution)
- Node.js (v18 or newer)
- PM2 (`npm install -g pm2`)

### Clone the Repository

```bash
git clone https://github.com/Fanatic911/Syntra.git
cd Syntra
```

### Install Dependencies

```bash
npm install
```

### Create Your Admin Account

```bash
node utils/createAdmin.js <username> <password>
```

### (Optional) Configure a Third-Party Captcha

By default Syntra uses its own built-in local captcha — no extra setup required.
If you'd rather use Cloudflare Turnstile, hCaptcha, or Google reCAPTCHA, copy the example
environment file and fill in the keys for the provider you want:

```bash
cp .env.example .env
nano .env
```

Then select the provider from the admin panel under **Controls → Captcha Provider**.
If the keys in `.env` are missing or invalid, Syntra automatically falls back to the local captcha.

### Start the Application

Run Syntra with PM2 to keep the application running in the background:

```bash
pm2 start server.js --name "syntra"
pm2 save
pm2 startup
```

The forum will be available on `http://localhost:3000` by default.

---

## Cloudflare Tunnel

To expose your forum over HTTPS without opening firewall ports, Syntra can be used with **Cloudflare Tunnel**.

### Install Cloudflared

Install the `cloudflared` connector by following the [official Cloudflare documentation](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).

### Authenticate

```bash
cloudflared tunnel login
```

### Create a Tunnel

```bash
cloudflared tunnel create syntra-tunnel
```

### Configure the Tunnel

From your Cloudflare Dashboard, navigate to:

```
Networks → Tunnels
```

Select your tunnel and add a **Public Hostname** using the following configuration:

| Setting   | Value             |
|-----------|-------------------|
| Subdomain | `syntra`          |
| Domain    | `your-domain.xyz` |
| Service   | HTTP              |
| URL       | `localhost:3000`  |

### Install the Service

To ensure the tunnel starts automatically after a reboot:

```bash
sudo cloudflared service install
sudo systemctl enable --now cloudflared
```

---

## Updating

```bash
cd Syntra
git pull
npm install
pm2 restart syntra
```

---

## Contributing

Contributions are welcome.
If you discover a bug or have an idea for improvement, feel free to open an issue or submit a pull request.

---

## License

Syntra is distributed under an open-source license.
See the [LICENSE](LICENSE) file for more information.