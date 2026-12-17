# Self-hosted encrypted snapshots

Use one directory, service key and server per learner. This is an explicit push/pull workflow. The server listens only on IPv4 loopback. Use an authenticated SSH tunnel between devices. Never expose the HTTP listener publicly. The server host sees encrypted bytes, revision numbers, request timing and the service credential. It never receives the encryption passphrase.

## Start the service

On a trusted host with Node.js 26, copy snapshot-server.mjs from the release checkout. No other dependencies are required. Use a private directory on a persistent filesystem supporting atomic hard links. Keep its own backups and monitor available space. Every accepted push adds one immutable revision up to 32 MB. There is no automatic pruning.

Create an independent random 32-byte or longer URL-safe service secret in a password manager. On a Bash host use masked input and keep the service environment private.

```sh
umask 077
read -rs -p 'Snapshot service secret ' CLASSMATE_SYNC_SECRET
export CLASSMATE_SYNC_SECRET
export CLASSMATE_SYNC_DIR="$HOME/.classmate-snapshots"
node snapshot-server.mjs
```

The default port is 8791. Override it with CLASSMATE_SYNC_PORT. To access a remote host from a learner device, verify the host key and keep this tunnel open.

```sh
ssh -N -L 127.0.0.1:8791:127.0.0.1:8791 learner@your-host
```

## Pair, transfer and recover

1. Back up both profiles first. Choose Settings → Encrypted snapshots → Inspect remote revision. Enter the local forwarded port and masked service key. Revision zero means empty.
2. On the source device choose Initialize from this device. Supply the key and a different strong encryption passphrase of 12 or more characters. Store both securely. Lost passphrases cannot be recovered.
3. On the second device use an empty profile and choose Pair and pull. Reenter the separate secrets. Pairing retains only revision, workspace ID, local port and digests. The service key and passphrase are requested per operation.
4. Pull before studying and push when finished. The client validates authenticated ciphertext and record references. A stale push fails. A pull into a changed profile also fails unless content is identical. There is no automatic merge.
5. For a conflict, export the local encrypted backup, inspect the remote revision and use Recover revision to create a separate encrypted backup. Compare in a fresh CLASSMATE_HOME before choosing a version. To keep remote, restore its backup in a separate profile and pair there. To keep local without overwriting the other history, initialize a new server directory and pair other devices to that workspace. After an interrupted push inspect the head before retrying. A fully committed revision may already exist. Disconnect only forgets local pairing.

## Included data

Notes, imported Library documents, study goals, course and assessment records, practice and review history, ordinary saved chats, independent planner tasks, study hours and selected learning settings are encrypted on the client. Inspect your own written content for personal information before enabling transfer. ClassMate cannot detect secrets pasted into a note. Canvas cache, linked school and calendar tasks, fixed calendar entries, speech settings, credentials, pairing data, runtime paths, audio and models stay out of the portable snapshot. Calendar and linked tasks already on the receiving device remain local. Manual backups include the full planner and exclude raw Canvas records. Only share learning material you have permission to transfer.

The service uses bearer authentication, conditional If-Match writes and an immutable numbered file per successful revision. Interrupted staging files are ignored. Use one trusted server and filesystem. This is not a multi-tenant system or a complete defense against a malicious storage administrator. The automated test uses a real loopback service and independent disposable profiles. External SSH deployment has not been exercised.
