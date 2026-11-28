# Buat versi logo untuk game dari logo asal (docs/brand/ccs_logo_original.jpg):
# 1) buang latar terang yang bersambung dengan tepi gambar (flood-fill) -> telus
# 2) kecilkan ke lebar tepat untuk skrin (lebar dunia x ZOOM 3) dengan bicubic
# Guna:  powershell -ExecutionPolicy Bypass -File scripts/make-logo.ps1
param(
  [string]$Src = "docs/brand/ccs_logo_original.jpg",
  [string]$Out = "public/assets/brand/logo_title.png",
  [int]$Width = 750,
  [int]$Tol = 64
)
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
public static class LogoCut {
  public static Bitmap Cut(Bitmap src, int tol) {
    int w = src.Width, h = src.Height;
    var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
    using (var g = Graphics.FromImage(bmp)) g.DrawImage(src, 0, 0, w, h);
    var rect = new Rectangle(0, 0, w, h);
    var data = bmp.LockBits(rect, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
    int n = w * h;
    var px = new int[n];
    Marshal.Copy(data.Scan0, px, 0, n);
    // Warna latar = purata 4 sudut
    int[] corners = { 0, w - 1, (h - 1) * w, n - 1 };
    int br = 0, bg = 0, bb = 0;
    foreach (var i in corners) { br += (px[i] >> 16) & 255; bg += (px[i] >> 8) & 255; bb += px[i] & 255; }
    br /= 4; bg /= 4; bb /= 4;
    Func<int, int> dist = p => Math.Max(Math.Abs(((p >> 16) & 255) - br), Math.Max(Math.Abs(((p >> 8) & 255) - bg), Math.Abs((p & 255) - bb)));
    // Flood-fill dari tepi: piksel serupa latar yang bersambung dengan tepi
    var isBg = new bool[n];
    var q = new Queue<int>();
    for (int x = 0; x < w; x++) { q.Enqueue(x); q.Enqueue((h - 1) * w + x); }
    for (int y = 0; y < h; y++) { q.Enqueue(y * w); q.Enqueue(y * w + w - 1); }
    while (q.Count > 0) {
      int i = q.Dequeue();
      if (isBg[i] || dist(px[i]) > tol) continue;
      isBg[i] = true;
      int x = i % w, y = i / w;
      if (x > 0) q.Enqueue(i - 1);
      if (x < w - 1) q.Enqueue(i + 1);
      if (y > 0) q.Enqueue(i - w);
      if (y < h - 1) q.Enqueue(i + w);
    }
    // Latar -> telus; piksel tepi (bersebelahan latar) separa telus ikut jarak warna
    var outPx = new int[n];
    for (int i = 0; i < n; i++) {
      int p = px[i];
      if (isBg[i]) {
        int d = dist(p);
        // Bawah separuh toleransi = latar penuh (telus); antara separuh & penuh = tepi lembut
        int lo = tol / 2;
        int a = Math.Min(255, Math.Max(0, ((d - lo) * 255) / Math.Max(1, tol - lo)));
        // Bila hampir telus, warna dipulihkan dari campuran dengan latar
        if (a < 8) { outPx[i] = 0; continue; }
        float af = a / 255f;
        int r = Clamp((int)((((p >> 16) & 255) - (1 - af) * br) / af));
        int gg = Clamp((int)((((p >> 8) & 255) - (1 - af) * bg) / af));
        int b = Clamp((int)(((p & 255) - (1 - af) * bb) / af));
        outPx[i] = (a << 24) | (r << 16) | (gg << 8) | b;
      } else {
        outPx[i] = p | unchecked((int)0xFF000000);
      }
    }
    Marshal.Copy(outPx, 0, data.Scan0, n);
    bmp.UnlockBits(data);
    return bmp;
  }
  static int Clamp(int v) { return v < 0 ? 0 : (v > 255 ? 255 : v); }
}
"@
$root = Split-Path -Parent $PSScriptRoot
$srcPath = Join-Path $root $Src
$outPath = Join-Path $root $Out
$img = [System.Drawing.Bitmap]::FromFile($srcPath)
$cut = [LogoCut]::Cut($img, $Tol)
$img.Dispose()
$h = [int][Math]::Round($cut.Height * $Width / $cut.Width)
$small = New-Object System.Drawing.Bitmap($Width, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppPArgb)
$g = [System.Drawing.Graphics]::FromImage($small)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
$g.DrawImage($cut, 0, 0, $Width, $h)
$g.Dispose()
$cut.Dispose()
New-Item -ItemType Directory -Force (Split-Path -Parent $outPath) | Out-Null
$small.Save($outPath, [System.Drawing.Imaging.ImageFormat]::Png)
$small.Dispose()
Write-Output "logo: $outPath ($Width x $h)"
