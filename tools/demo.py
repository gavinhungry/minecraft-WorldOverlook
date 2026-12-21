"""Serve the dashboard locally with fixed Minecraft server and world data."""

import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit


DASHBOARD = Path(__file__).resolve().parents[1] / 'dashboard'
PRESETS = {
  'day': {'time': 6000},
  'sunset': {'time': 12500},
  'night': {'time': 18000},
  'storm': {'time': 9000, 'weather': 'thunder'},
  'empty': {'time': 6000, 'java': 0, 'bedrock': 0},
  'offline': {},
}


def parse_args():
  parser = argparse.ArgumentParser(description=__doc__)
  parser.add_argument('--port', type=int, default=8000)
  parser.add_argument('--preset', choices=PRESETS, default='day')
  parser.add_argument('--name', default='Evergreen')
  parser.add_argument('--motd', default='A little corner of the world')
  parser.add_argument('--host', default='play.example.com', help='displayed Minecraft address')
  parser.add_argument('--java', type=int, help='Java player count')
  parser.add_argument('--bedrock', type=int, help='Bedrock player count')
  parser.add_argument('--max', type=int, default=20, help='server capacity')
  parser.add_argument('--time', type=int, help='Minecraft ticks (0–23999)')
  parser.add_argument('--day', type=int, default=248)
  parser.add_argument('--weather', choices=['clear', 'rain', 'thunder'])
  parser.add_argument('--mode', choices=['survival', 'creative', 'adventure', 'spectator'],
                      default='survival')
  parser.add_argument('--difficulty', choices=['peaceful', 'easy', 'normal', 'hard'],
                      default='normal')
  parser.add_argument('--hardcore', action='store_true')
  parser.add_argument('--freeze', action='store_true', help='pause animations for screenshots')
  args = parser.parse_args()
  defaults = {'java': 5, 'bedrock': 2, 'time': 6000, 'weather': 'clear'}
  defaults.update(PRESETS[args.preset])
  for key, value in defaults.items():
    if getattr(args, key) is None:
      setattr(args, key, value)

  if not 1 <= args.port <= 65535:
    parser.error('port must be between 1 and 65535')
  if min(args.java, args.bedrock, args.day) < 0:
    parser.error('player counts and day must be non-negative')
  if args.java + args.bedrock > args.max:
    parser.error('total players cannot exceed --max')
  if not 0 <= args.time < 24000:
    parser.error('time must be between 0 and 23999')
  return args


def snapshots(args):
  common = {
    'name': args.name, 'players': args.java + args.bedrock, 'maxPlayers': args.max,
  }
  return {
    '/v1/server': {
      **common, 'description': args.motd, 'version': '26.3', 'protocol': 777,
      'javaPlayers': args.java, 'bedrockPlayers': args.bedrock,
    },
    '/v1/join': {
      **common, 'level': args.motd, 'version': '26.71', 'protocol': 2259,
    },
    '/v1/world': {
      'time': args.time, 'day': args.day, 'weather': args.weather,
      'gameMode': args.mode, 'difficulty': args.difficulty, 'hardcore': args.hardcore,
    },
  }


class DemoHandler(SimpleHTTPRequestHandler):
  def do_GET(self):
    path = urlsplit(self.path).path
    args = self.server.args
    if path in self.server.data:
      if args.preset == 'offline':
        self.send_response(503)
        self.end_headers()
        return
      self.respond('application/json', json.dumps(self.server.data[path]))
    elif path == '/status.js':
      # The address and lightning preference come from the browser, not the API.
      script = (DASHBOARD / 'status.js').read_text(encoding='utf-8')
      if args.freeze:
        script = script.replace('motion.matches', 'false')
      script = script.replace('location.hostname', json.dumps(args.host), 1)
      self.respond('text/javascript', script)
    elif path == '/status.css' and args.freeze:
      css = (DASHBOARD / 'status.css').read_text(encoding='utf-8')
      self.respond('text/css', css + '\n* { animation-play-state: paused !important; }\n')
    else:
      super().do_GET()

  def respond(self, content_type, text):
    body = text.encode('utf-8')
    self.send_response(200)
    self.send_header('Content-Type', content_type + '; charset=utf-8')
    self.send_header('Content-Length', str(len(body)))
    self.end_headers()
    self.wfile.write(body)

  def end_headers(self):
    self.send_header('Cache-Control', 'no-store')
    super().end_headers()


if __name__ == '__main__':
  args = parse_args()
  handler = partial(DemoHandler, directory=str(DASHBOARD))
  with ThreadingHTTPServer(('127.0.0.1', args.port), handler) as server:
    server.args = args
    server.data = snapshots(args)
    print(f'Previewing {args.preset} at http://127.0.0.1:{args.port}/', flush=True)
    try:
      server.serve_forever()
    except KeyboardInterrupt:
      pass
