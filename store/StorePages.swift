// swift store/StorePages.swift <capture folder> <output folder>
import AppKit
import CoreText
let pages = [
 ("cards","Keep the cards","and the art."),
 ("home","Remember their","first drawings."),
 ("albums","An album for","every chapter."),
 ("people","Find a card by","who sent it.")
]
func font(_ name:String,_ size:CGFloat)->NSFont {
 let u=URL(fileURLWithPath:"assets/fold/"+name+".ttf")
 let f=CGFont(CGDataProvider(url:u as CFURL)!)!
 return CTFontCreateWithGraphicsFont(f,size,nil,nil) as NSFont
}
for device in ["iphone","ipad"] {
 for (tab,line1,line2) in pages {
  let phone=device=="iphone"
  let input=CommandLine.arguments[1]+"/"+device+"-memories-"+tab+".png"
  let shot=NSBitmapImageRep(data:try Data(contentsOf:URL(fileURLWithPath:input)))!.cgImage!
  let w=CGFloat(shot.width),h=CGFloat(shot.height)
  let c=CGContext(data:nil,width:shot.width,height:shot.height,bitsPerComponent:8,bytesPerRow:0,space:CGColorSpace(name:CGColorSpace.sRGB)!,bitmapInfo:CGImageAlphaInfo.noneSkipLast.rawValue)!
  c.drawLinearGradient(CGGradient(colorsSpace:c.colorSpace,colors:[NSColor(srgbRed:0.66,green:0.35,blue:0.39,alpha:1).cgColor,NSColor(srgbRed:0.81,green:0.54,blue:0.54,alpha:1).cgColor] as CFArray,locations:[0,1])!,start:CGPoint(x:0,y:h),end:.zero,options:[])
  let scale:CGFloat=phone ? 0.785:0.755
  let r=CGRect(x:w*(1-scale)/2,y:h*0.036,width:w*scale,height:h*scale)
  let radius=w*(phone ? 0.068:0.027)
  let frame=CGPath(roundedRect:r.insetBy(dx:-10,dy:-10),cornerWidth:radius+10,cornerHeight:radius+10,transform:nil)
  c.saveGState()
  c.setShadow(offset:CGSize(width:0,height:-19),blur:42,color:NSColor(srgbRed:0.3,green:0.08,blue:0.14,alpha:0.34).cgColor)
  c.setFillColor(NSColor.white.cgColor);c.addPath(frame);c.fillPath()
  c.restoreGState()
  c.saveGState()
  c.addPath(CGPath(roundedRect:r,cornerWidth:radius,cornerHeight:radius,transform:nil));c.clip()
  c.interpolationQuality = .high
  c.draw(shot,in:r)
  c.restoreGState()
  let size=w*(phone ? 0.134:0.092)
  for (i,str) in [line1,line2].enumerated(){
   let face=font(i==0 ? "CormorantGaramond_600SemiBold":"CormorantGaramond_500Medium_Italic",size)
   let text=CTLineCreateWithAttributedString(NSAttributedString(string:str,attributes:[.font:face,.foregroundColor:NSColor.white]))
   let bounds=CTLineGetBoundsWithOptions(text,.useGlyphPathBounds)
   c.textPosition=CGPoint(x:w/2-bounds.midX,y:(h+r.maxY)/2+size*(i==0 ? 0.5 : -0.5)-bounds.midY)
   CTLineDraw(text,c)
  }
  let file=CommandLine.arguments[2]+"/"+device+"-rose-"+tab+".jpg"
  try NSBitmapImageRep(cgImage:c.makeImage()!).representation(using:.jpeg,properties:[.compressionFactor:0.96])!.write(to:URL(fileURLWithPath:file))
 }
}
