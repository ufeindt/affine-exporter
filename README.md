# affine-exporter

Simple Markdown exporter for [AFFiNE](https://affine.pro/) workspaces (cloud or
self-hosted). This script is largely derived from the original
[affine-exporter](https://www.npmjs.com/package/affine-exporter) by pengxiao, used under
the MIT lincense.

## Usage

You will need the following information:
- `workspace_id`: Part of your workspace's URL, after `workspace/` up to the next slash.
- `token`: The `affine_session` value from your cookie. (Open your browser's developer
  tools to retrieve this. You should be able to find the cookie under "Storage".)

With the package manager of your choice (e.g. [npm](https://www.npmjs.com/),
[yarn](https://yarnpkg.com/), [pnpm](https://pnpm.io/)), run the following:

```shell
npm install
npm run export -w <workspace_id> -t <token>  
```

```shell
yarn install
yarn run export -w <workspace_id> -t <token>  
```

```shell
pnpm install
pnpm run export -w <workspace_id> -t <token>  
```

If you are self-hosting, also include `-h <host_url>`.

## All Options

```
Usage: affine-exporter -w <workspace_id> [-t <token>]

Options:
      --help          Show help                                        [boolean]
      --version       Show version number                              [boolean]
  -t, --token         refresh token                                     [string]
  -w, --workspace_id  workspace id                           [string] [required]
  -o, --output_dir    output directory                                  [string]
  -h, --host          Host URL                                          [string]
```