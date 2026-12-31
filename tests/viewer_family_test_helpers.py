def select_view(page, mode):
    select=page.locator('#dubDockView')
    frame=page.frame_locator('#dubMixView')
    if mode in ('depth','depth-hybrid','depth-waterfall','depth-surface'):
        select.select_option('depth-surface')
        if mode=='depth-surface':
            frame.locator('#dubFamilySurface').click()
        else:
            frame.locator('#dubFamilyWaterfall').click()
            frame.locator('#dubWireStyle').select_option(mode)
    else:
        select.select_option(mode)
