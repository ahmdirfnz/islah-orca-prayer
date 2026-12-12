# Islah Prayer Times for Orca

The Orca desktop status bar shows the next of the five daily prayers in Malaysia Time (MYT), using a 12-hour clock with AM and PM. The first version covers Kuala Lumpur, George Town, Johor Bahru, Kuching, and Kota Kinabalu. Choose your city in Orca. The plugin uses its JAKIM zone and requires no location permission or Islah account.

## Install from GitHub

Use Orca desktop 1.4.248 or later.

```sh
orca plugin install ahmdirfnz/islah-orca-prayer@v0.1.0
```

## Install from a local checkout

Run this from the folder containing the plugin’s `orca-plugin.json`.

```sh
orca plugin install "$PWD"
```

Orca prints the plugin’s access and an approval command. Review the access and rerun the command it prints to enable the plugin. A folder install uses the ID `local.islah-prayer`.

## Install from Orca Community Plugins after listing

In **Settings → Plugins → Add marketplace**, enter `https://github.com/stablyai/orca-community-plugins.git` with ref `main`. Find **Islah Prayer Times** (`ahmdirfnz.islah-prayer`), review its access, and approve the installation. See the [Community catalog](https://github.com/stablyai/orca-community-plugins).

## Access and data

The plugin runs a trusted Node worker with your user account’s access to the machine running Orca. Orca shows this as **Full access**. The worker reads the selected city and reminder setting (`settings:own`), saves the last delivered reminder timestamp per zone (`storage:own`), and asks Orca to show desktop notifications (`notifications:show`).

The worker requests the selected JAKIM zone and year over HTTPS from `islah.my` and caches the timetable in memory until the worker stops.

## Configure reminders

1. Open **Settings → Plugins → Islah Prayer Times**, then choose a **City**.
2. Set **Remind me** to the prayer time or 5, 10, 15, or 30 minutes before. Reminders start off.
3. To check your desktop notification setup, run **Islah: Send test reminder** from Orca’s command palette.

Orca must be running and the computer awake when a reminder is due. The plugin skips reminders more than 30 seconds late. System notification settings control whether Orca can show a banner. During a connection failure the plugin retries in one minute. If Islah has yet to publish a date, the widget shows that the timetable is unavailable once it reaches that date.

## Validate the package offline

```sh
orca plugin validate . --json
orca plugin inspect . --json
```

For development, run the timetable tests with `node --test *.test.mjs`. `orca plugin check .` runs the worker. With the local plugin installed and enabled, `orca plugin shot local.islah-prayer --status-bar` captures the status bar.

- [Islah prayer-time API documentation](https://islah.my/api/index.html)
- [Orca plugin authoring](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-authoring.md)
- [Orca plugin host API](https://github.com/stablyai/orca/blob/main/docs/reference/plugin-host-api.md)
