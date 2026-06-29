# Syntra

**Syntra** is an open-source, lightweight forum platform designed for simplicity, performance, and easy deployment.

Its goal is to provide a reliable foundation for creating community forums while remaining easy to install, configure, and maintain.

---

## Features

- **User Authentication**
  - Secure sign up and login system.

- **Content Feed**
  - Create, publish, and browse posts.

- **Interaction System**
  - Comment on posts and react with likes.

- **User Profiles**
  - Dedicated and customizable profile pages.

- **Database Integration**
  - Simple, reliable, and scalable database structure.

- **Easy Deployment**
  - Optimized for quick installation on Debian-based Linux servers.

---

## Installation

### Requirements

Before installing Syntra, ensure your server includes the following:

- Debian
- Node.js
- PM2

---

### Clone the Repository

```bash
git clone https://github.com/Fanatic911/Syntra.git
cd Syntra
```

### Install Dependencies

```bash
npm install
```

### Start the Application

Run Syntra with PM2 to keep the application running in the background.

```bash
pm2 start server.js --name "syntra"
```

---

## Cloudflare Tunnel

To expose your forum over HTTPS without opening firewall ports, Syntra can be used with **Cloudflare Tunnel**.

### Install Cloudflared

Install the `cloudflared` connector by following the official Cloudflare documentation.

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

| Setting | Value |
|---------|-------|
| Subdomain | `syntra` |
| Domain | `your-domain.xyz` |
| Service | HTTP |
| URL | `localhost:3000` |

### Install the Service

To ensure the tunnel starts automatically after a reboot:

```bash
sudo cloudflared service install
sudo systemctl start cloudflared
```

---

## Contributing

Contributions are welcome.

If you discover a bug or have an idea for improvement, feel free to open an issue or submit a pull request.

---

## License

Syntra is distributed under an open-source license.

See the LICENSE file for more information.
