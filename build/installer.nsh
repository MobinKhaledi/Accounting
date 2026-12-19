; electron-builder NSIS hook.
; The desktop app stores shared data under ProgramData, so grant standard users
; modify access to this app-owned data directory during the elevated install.

!macro customInstall
  ReadEnvStr $0 "ProgramData"
  StrCmp $0 "" program_data_missing
  CreateDirectory "$0\Accounting"
  CreateDirectory "$0\Accounting\Database"
  CreateDirectory "$0\Accounting\Profile"

  ExecWait '"$SYSDIR\icacls.exe" "$0\Accounting" /grant *S-1-5-32-545:(OI)(CI)M /T' $1
  StrCmp $1 0 permissions_ready
  MessageBox MB_ICONSTOP|MB_OK "Could not configure permissions for the Accounting data folder. Installation will be stopped to avoid an unusable data directory."
  Abort

program_data_missing:
  MessageBox MB_ICONSTOP|MB_OK "Windows did not provide the ProgramData directory. Installation cannot continue safely."
  Abort

permissions_ready:
!macroend
