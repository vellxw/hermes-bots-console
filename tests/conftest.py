import sys
from types import ModuleType

import pytest


@pytest.fixture
def profile_dirs(tmp_path, monkeypatch):
    home = tmp_path / "hermes-home"
    named = home / "profiles" / "researcher"
    named.mkdir(parents=True)
    dirs = {"default": home, "researcher": named}
    profiles = ModuleType("hermes_cli.profiles")
    profiles.profile_exists = dirs.__contains__
    profiles.get_profile_dir = dirs.__getitem__
    cli = ModuleType("hermes_cli")
    cli.profiles = profiles
    monkeypatch.setitem(sys.modules, "hermes_cli", cli)
    monkeypatch.setitem(sys.modules, "hermes_cli.profiles", profiles)
    return dirs
