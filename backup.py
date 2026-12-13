"""Copy the live database safely. Usage: backup.py DB FOLDER  (keeps one file per weekday)"""
import datetime
import os
import sqlite3
import sys
from zoneinfo import ZoneInfo

source, folder = sys.argv[1], sys.argv[2]
name = 'app-%d.db' % datetime.datetime.now(ZoneInfo('Asia/Seoul')).isoweekday()
src = sqlite3.connect(source)
dst = sqlite3.connect(os.path.join(folder, name))
src.backup(dst)
dst.close()
src.close()
