$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
npm.cmd ci --ignore-scripts
if ($LASTEXITCODE) {throw 'Dependency installation failed'}
$hash='7BEBDACB6346BE6A2E5F486004D822A7D64FB96035405A43C289AF77B4020271'
if (!(Test-Path model.onnx)) {
    curl.exe -fL https://huggingface.co/david-b59/brain-tumor-classifier/resolve/7047d907eaefc9b8e8a9d993c49c84e34f2ad489/model.onnx -o model.partial
    if ($LASTEXITCODE -or (Get-FileHash model.partial).Hash -ne $hash) {throw 'Model download failed verification'}
    Rename-Item model.partial model.onnx
}
if ((Get-FileHash model.onnx).Hash -ne $hash) {throw 'Model checksum mismatch'}
New-Item -ItemType Directory -Force samples | Out-Null
$source='https://raw.githubusercontent.com/shsarv/Machine-Learning-Projects/main/BRAIN%20TUMOR%20DETECTION%20%5BEND%202%20END%5D/Brain-Tumor-Test-Images'
$checksums=@{
    '1.jpg' = 'CA5A8F4A3F1039AE80584B6F336529350A2F87AF3657F81DAC2CB94EB8F94112'
    '2.jpg' = 'EC5D51AE230168A5069318640D99F4D9857F1E844CBD16802BA8767F4F800712'
    '3.jpg' = '0BDB334B445CF92325BCCBB5A56C26EB589158901D6858644E425B32DE4390FE'
    '4.jpg' = '1AACC19370AD23FBBA6002C3B7C8DB38B63E54B1211533BAF7E50991A11F71E7'
    '5.jpg' = 'F9E69558EE9B06A6D2D7263ACC33DDC556CAF8F75D00C4A8A23A2B38E40F5AB1'
    '6.jpg' = '7774A64CFF59753756A798AE3B5B29ACC37197745DA3FDA378BDF640A6E87420'
    '8.jpg' = 'A255375295B5187939ECBE1B26E753DBA49C666E3EC1904FEF2384C7CB6A7ABE'
    '9.jpg' = '030E58E715469B915D496193AB5B788BA635667D669750487A1CD52FD549D942'
}
foreach ($file in $checksums.Keys) {
    $dest = Join-Path samples $file
    if (!(Test-Path $dest)) {
        curl.exe -fsSL "$source/$file" -o "$dest.partial"
        if ($LASTEXITCODE -or (Get-FileHash "$dest.partial").Hash -ne $checksums[$file]) {
            throw "Sample download failed verification for $file"
        }
        Move-Item -LiteralPath "$dest.partial" -Destination $dest
    }
}
