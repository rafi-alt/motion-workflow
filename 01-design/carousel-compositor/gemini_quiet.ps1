# Drives the Gemini tab in Edge through Windows UI Automation only: no focus change, no mouse,
# no keys, no clipboard. Used by gemini_gen.py --quiet when Edge cannot be brought to the front
# (for example while After Effects has the focus). Text prompts only.
#   -Action state      prints  prompt=<n> send=<n> download=<n> newchat=<n>
#   -Action send       puts the text of -PromptFile into the prompt field and presses Send
#   -Action download   presses a "Download full-sized image" button: the last, or -Index n (0 = the chat's first image)
#   -Action reload     reloads the page (needed between two downloads from one chat)
#   -Action show       un-minimises Edge without bringing it to the front (a minimised page ignores Send)
#   -Action newchat    presses "New chat"
#   -Action open       opens the chat whose sidebar title is the text given in -PromptFile
#   -Action limit      prints LIMIT if the page says the image limit is reached
param([string]$Action = "state", [string]$PromptFile = "", [int]$Index = -1)
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
$AE = [System.Windows.Automation.AutomationElement]
$Scope = [System.Windows.Automation.TreeScope]
$cls = New-Object System.Windows.Automation.PropertyCondition($AE::ClassNameProperty, "Chrome_WidgetWin_1")
$win = $null
foreach ($w in $AE::RootElement.FindAll($Scope::Children, $cls)) {
    if ($w.Current.Name -like "*Gemini*Edge*") { $win = $w; break }
}
if (-not $win) { "NOWINDOW"; exit 2 }

function Find-Named([string]$name) {
    $c = New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $name)
    return $win.FindAll($Scope::Descendants, $c)
}

# Gemini renamed its download button on 25 Nov 2026 ("full-sized" became "full size"). The driver looked for
# the old name only, never saw a finished picture and sent the prompt again. Both spellings count now.
function Find-Download {
    $old = New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, "Download full-sized image")
    $new = New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, "Download full size image")
    return $win.FindAll($Scope::Descendants, (New-Object System.Windows.Automation.OrCondition($old, $new)))
}

switch ($Action) {
    "state" {
        "prompt=" + (Find-Named "Enter a prompt for Gemini").Count + " send=" + (Find-Named "Send message").Count +
            " download=" + (Find-Download).Count + " newchat=" + (Find-Named "New chat").Count
    }
    "send" {
        $text = [System.IO.File]::ReadAllText($PromptFile, [System.Text.Encoding]::UTF8)
        $done = $false
        foreach ($e in (Find-Named "Enter a prompt for Gemini")) {
            $p = $null
            if ($e.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$p)) {
                $p.SetValue($text)
                $done = $true
                break
            }
        }
        if (-not $done) { "NOPROMPT"; exit 3 }
        Start-Sleep -Milliseconds 1800
        $b = Find-Named "Send message"
        if ($b.Count -lt 1) { "NOSEND"; exit 4 }
        $b[0].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        "SENT"
    }
    "download" {
        $b = Find-Download
        if ($b.Count -lt 1) { "NODOWNLOAD"; exit 5 }
        $i = $Index
        if ($i -lt 0) { $i = $b.Count + $Index }
        $b[$i].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        "DOWNLOADING"
    }
    "reload" {
        # Edge lets a page start one download by itself; a second from the same page is held back.
        # Reloading the chat (its images stay) resets that.
        $b = Find-Named "Refresh"
        if ($b.Count -lt 1) { "NOREFRESH"; exit 7 }
        $b[0].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        "RELOADING"
    }
    "show" {
        # Un-minimise WITHOUT activating (SW_SHOWNOACTIVATE), then send the window to the bottom of the stack, so it
        # neither takes the focus nor covers what the user is working in. A normal restore brings Edge in front
        # (that happened once on 25 Nov). Tried the same day: the focus stays where it was, and a page that is
        # behind other windows still takes Send. Does nothing if the window is not minimised.
        Add-Type -Namespace Win -Name Api -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool ShowWindowAsync(System.IntPtr h, int n);
[DllImport("user32.dll")] public static extern bool IsIconic(System.IntPtr h);
[DllImport("user32.dll")] public static extern bool SetWindowPos(System.IntPtr h, System.IntPtr after, int x, int y, int cx, int cy, uint flags);
'@
        $h = [System.IntPtr]$win.Current.NativeWindowHandle
        if (-not [Win.Api]::IsIconic($h)) { "ALREADY"; exit 0 }
        [void][Win.Api]::ShowWindowAsync($h, 4)
        Start-Sleep -Milliseconds 400
        [void][Win.Api]::SetWindowPos($h, [System.IntPtr]1, 0, 0, 0, 0, 0x0013)      # HWND_BOTTOM; no size, no move, no activate
        "SHOWN"
    }
    "hide" {
        # Minimise again without activating anything (SW_SHOWMINNOACTIVE), when the runs are done.
        Add-Type -Namespace Win -Name ApiH -MemberDefinition '[DllImport("user32.dll")] public static extern bool ShowWindowAsync(System.IntPtr h, int n);'
        [void][Win.ApiH]::ShowWindowAsync([System.IntPtr]$win.Current.NativeWindowHandle, 7)
        "HIDDEN"
    }
    "newchat" {
        $b = Find-Named "New chat"
        if ($b.Count -lt 1) { "NONEWCHAT"; exit 6 }
        $b[0].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        "NEWCHAT"
    }
    "open" {
        # Open one chat from the sidebar by its title (-PromptFile carries the title here, as plain text).
        $c = New-Object System.Windows.Automation.AndCondition(
            (New-Object System.Windows.Automation.PropertyCondition($AE::NameProperty, $PromptFile)),
            (New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Hyperlink)))
        $b = $win.FindAll($Scope::Descendants, $c)
        if ($b.Count -lt 1) { "NOCHAT"; exit 8 }
        $b[0].GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
        "OPENED"
    }
    "limit" {
        $t = New-Object System.Windows.Automation.PropertyCondition($AE::ControlTypeProperty, [System.Windows.Automation.ControlType]::Text)
        foreach ($e in $win.FindAll($Scope::Descendants, $t)) {
            if ($e.Current.Name -like "*as soon as your limit resets*") { "LIMIT"; exit 0 }
        }
        "OK"
    }
}
