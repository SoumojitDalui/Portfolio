# run.ps1 <python file and arguments>: starts it on its own, so it outlives this connection
$c='"C:\Program Files\Blender Foundation\Blender 5.2\5.2\python\bin\python.exe" ' + ($args -join ' ')
$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = $c; CurrentDirectory = 'D:\claude-render\v3' }
"started pid $($r.ProcessId) code $($r.ReturnValue)"
