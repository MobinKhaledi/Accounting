#define ProductVersion "1.1.0"
[Setup]
AppId={{B1A2F0D8-91E8-4D12-9D10-ACCE20261119}
AppName={code:GetAppName}
AppVersion={#ProductVersion}
DefaultDirName={autopf}\Accounting
DefaultGroupName={code:GetAppName}
UninstallDisplayIcon={app}\icon\icon.ico
SetupIconFile=..\icon\icon.ico
OutputDir=..\dist-installer
OutputBaseFilename=Accounting-Setup-{#ProductVersion}
PrivilegesRequired=admin
ArchitecturesInstallIn64BitMode=x64
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
Uninstallable=yes

[Dirs]
Name: "{commonappdata}\{code:GetAppName}"; Permissions: users-modify
Name: "{commonappdata}\{code:GetAppName}\Database"; Permissions: users-modify
Name: "{commonappdata}\{code:GetAppName}\Profile"; Permissions: users-modify

[Files]
Source: "..\dist\win-unpacked\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "app-name.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{code:GetAppName}"; Filename: "{app}\Accounting.exe"; WorkingDir: "{app}"; IconFilename: "{app}\icon\icon.ico"
Name: "{group}\Uninstall {code:GetAppName}"; Filename: "{uninstallexe}"; IconFilename: "{app}\icon\icon.ico"
Name: "{userappdata}\Microsoft\Internet Explorer\Quick Launch\{code:GetAppName}"; Filename: "{app}\Accounting.exe"; WorkingDir: "{app}"; IconFilename: "{app}\icon\icon.ico"

[Code]
var AppNamePage: TInputQueryWizardPage;
function MoveFileExW(lpExistingFileName, lpNewFileName: String; dwFlags: LongWord): Boolean;
  external 'MoveFileExW@kernel32.dll stdcall';
function CleanAppName(Value: String): String;
var I: Integer; C: Char;
begin
  Result := '';
  Value := Trim(Value);
  for I := 1 to Length(Value) do begin
    C := Value[I];
    if (Ord(C) >= 32) and (Pos(C, '<>:"/\|?*') = 0) then Result := Result + C;
  end;
  Result := Trim(Result);
  while (Length(Result) > 0) and ((Result[Length(Result)] = '.') or (Result[Length(Result)] = ' ')) do
    Delete(Result, Length(Result), 1);
  if Result = '' then Result := 'Accounting';
end;
function GetAppName(Param: String): String;
var Saved: String;
begin
  if Assigned(AppNamePage) then Result := CleanAppName(AppNamePage.Values[0])
  else if LoadStringFromFile(ExpandConstant('{app}\app-name.txt'), Saved) then Result := CleanAppName(Saved)
  else Result := 'Accounting';
end;
procedure CurPageChanged(CurPageID: Integer);
begin
  if CurPageID = wpSelectDir then
    WizardForm.DirEdit.Text := AddBackslash(ExpandConstant('{autopf}')) + GetAppName('');
  if CurPageID = wpSelectProgramGroup then
    WizardForm.GroupEdit.Text := GetAppName('');
end;
procedure InitializeWizard;
begin
  AppNamePage := CreateInputQueryPage(wpWelcome, 'نام برنامه', 'نام برنامه را مشخص کنید',
    'این نام برای پوشه برنامه، داده‌ها و میان‌برهای ویندوز استفاده می‌شود.');
  AppNamePage.Add('نام برنامه:', False);
  AppNamePage.Values[0] := 'دفتر سفارشات و حسابداری';
end;
function NextButtonClick(CurPageID: Integer): Boolean;
begin
  Result := True;
  if CurPageID = AppNamePage.ID then begin
    if CleanAppName(AppNamePage.Values[0]) = '' then begin
      MsgBox('نام معتبر وارد کنید.', mbError, MB_OK);
      Result := False;
    end;
  end;
end;
procedure CurStepChanged(CurStep: TSetupStep);
var S: String;
begin
  if CurStep = ssPostInstall then begin
    S := ExpandConstant('{app}\app-name.txt');
    SaveStringToFile(S, GetAppName(''), False);
  end;
end;
function InitializeUninstall: Boolean;
var Target, Source, Dest, SavedPath: String;
begin
  Result := MsgBox('آیا مطمئن هستید که می‌خواهید برنامه حذف شود؟' + #13#10 +
    'پوشه Database ابتدا به مکانی که انتخاب می‌کنید منتقل می‌شود. سایر داده‌های داخلی برنامه حذف خواهند شد.',
    mbConfirmation, MB_YESNO) = IDYES;
  if not Result then Exit;
  SavedPath := ExpandConstant('{commonappdata}\{code:GetAppName}\Profile\backup-path.txt');
  if LoadStringFromFile(SavedPath, Source) then Source := Trim(Source)
  else Source := ExpandConstant('{commonappdata}\{code:GetAppName}\Database');
  if DirExists(Source) then begin
    if not SelectDirectory('محل نگهداری اطلاعات Database را انتخاب کنید', '', Target) then begin
      Result := False;
      Exit;
    end;
    Dest := AddBackslash(Target) + 'Database';
    if DirExists(Dest) or FileExists(Dest) then begin
      MsgBox('در مقصد انتخاب‌شده پوشه Database از قبل وجود دارد. نام یا مقصد دیگری انتخاب کنید.', mbError, MB_OK);
      Result := False;
      Exit;
    end;
    if not MoveFileExW(Source, Dest, 10) then begin
      MsgBox('انتقال Database ناموفق بود؛ حذف نصب لغو شد تا اطلاعات محفوظ بماند.', mbError, MB_OK);
      Result := False;
      Exit;
    end;
  end;
  DelTree(ExpandConstant('{commonappdata}\{code:GetAppName}\Profile'), True, True, True);
end;
