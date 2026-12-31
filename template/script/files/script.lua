local function greet()
  mp.osd_message("Hello from an extension")
end

mp.register_event("file-loaded", greet)
