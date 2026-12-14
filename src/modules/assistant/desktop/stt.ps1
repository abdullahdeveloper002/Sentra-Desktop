# Listens to the microphone using the speech recogniser that is built into Windows
# (offline: nothing is sent to the internet). Prints one JSON line per thing it hears.
#
#   -Mode wake    only sentences that start with "Jarvis"
#   -Mode always  every sentence you say
param([string]$Mode = "wake")

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Send($obj) {
  [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
}

try {
  Add-Type -AssemblyName System.Speech
  $installed = [System.Speech.Recognition.SpeechRecognitionEngine]::InstalledRecognizers()
  if ($installed.Count -eq 0) {
    Send @{ type = "voice-status"; state = "error"; code = "no-recognizer"; message = "Windows has no speech recogniser installed." }
    exit 1
  }
  $info = $installed | Where-Object { $_.Culture.Name -like "en-*" } | Select-Object -First 1
  if (-not $info) { $info = $installed[0] }

  $engine = New-Object System.Speech.Recognition.SpeechRecognitionEngine($info)

  if ($Mode -eq "wake") {
    # Grammar: the word "Jarvis" followed by anything you say.
    $builder = New-Object System.Speech.Recognition.GrammarBuilder
    $builder.Culture = $info.Culture
    $builder.Append("Jarvis")
    $builder.AppendDictation()
    $grammar = New-Object System.Speech.Recognition.Grammar($builder)
  } else {
    $grammar = New-Object System.Speech.Recognition.DictationGrammar
  }
  $engine.LoadGrammar($grammar)
  $engine.SetInputToDefaultAudioDevice()
} catch {
  Send @{ type = "voice-status"; state = "error"; code = "init"; message = $_.Exception.Message }
  exit 1
}

Send @{ type = "voice-status"; state = "listening"; mode = $Mode; culture = $info.Culture.Name }

while ($true) {
  try {
    $result = $engine.Recognize([TimeSpan]::FromSeconds(10))
    if ($result -and $result.Text) {
      Send @{ type = "heard"; text = $result.Text; confidence = [math]::Round($result.Confidence, 2) }
    }
  } catch {
    Send @{ type = "voice-status"; state = "error"; code = "recognize"; message = $_.Exception.Message }
    Start-Sleep -Seconds 2
  }
}
